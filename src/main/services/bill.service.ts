import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate } from '@shared/types';
import { CreateBillSchema } from '@shared/schemas/bill';
import { newId } from '@main/utils/id';
import { nextNumber } from '@main/utils/numbering';
import { writeAudit } from '@main/utils/audit';
import { AccountService } from './accounting/account.service';
import { AccountingEngine } from './accounting/engine.service';
import { ReversalService } from './accounting/reversal.service';
import { getDoc, listDocs, voidDoc, type DocDetail, type DocFilter, type DocRow } from './billing/documents';
import { computeStatus, priceLines, sumByAccount } from './billing/shared';

export type BillRow = DocRow;
export type BillDetail = DocDetail;

export class BillService {
  constructor(
    private readonly db: Database.Database,
    private readonly engine: AccountingEngine = new AccountingEngine(db),
    private readonly reversal: ReversalService = new ReversalService(db, engine)
  ) {}

  create(ctx: Ctx, raw: z.input<typeof CreateBillSchema>, today: IsoDate) {
    const input = CreateBillSchema.parse(raw);
    if (input.dueDate < input.date) throw new AppError('VALIDATION_ERROR', 'Jatuh tempo tidak boleh sebelum tanggal tagihan');
    return this.db.transaction(() => {
      const party = this.db.prepare('SELECT party_type, is_active FROM parties WHERE business_id = ? AND id = ?').get(ctx.businessId, input.partyId) as any;
      if (!party || party.is_active !== 1 || party.party_type === 'CUSTOMER') throw new AppError('VALIDATION_ERROR', 'Pilih pemasok yang aktif');
      const ids = [...new Set(input.lines.map((l) => l.accountId))];
      const types = this.db.prepare(`SELECT id, account_type FROM accounts WHERE business_id = ? AND id IN (${ids.map(() => '?').join(',')})`).all(ctx.businessId, ...ids) as any[];
      if (types.length !== ids.length || types.some((t) => t.account_type !== 'EXPENSE' && t.account_type !== 'ASSET')) {
        throw new AppError('VALIDATION_ERROR', 'Akun baris tagihan harus akun beban atau aset');
      }

      const priced = priceLines(input.lines);
      const id = newId();
      const number = nextNumber(this.db, 'bills', 'bill_number', ctx.businessId, 'BIL', input.date);
      this.db.prepare(`INSERT INTO bills (id, business_id, party_id, bill_number, bill_date, due_date, total_amount, paid_amount, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`).run(id, ctx.businessId, input.partyId, number, input.date, input.dueDate, priced.total, computeStatus(priced.total, 0, input.dueDate, today), input.notes ?? null);
      const utang = new AccountService(this.db).getByCode(ctx, '2101');
      const journal = this.engine.post(
        { businessId: ctx.businessId, date: input.date, description: `Tagihan ${number}`, sourceModule: 'BILL', createdBy: ctx.userId },
        [...sumByAccount(priced.lines.map((l) => ({ accountId: l.accountId, subtotal: l.subtotal }))).map((a) => ({ accountId: a.accountId, debit: a.amount, credit: 0 })),
          { accountId: utang.id, debit: 0, credit: priced.total }]);
      this.db.prepare('UPDATE bills SET journal_entry_id = ? WHERE id = ?').run(journal.id, id);
      const ins = this.db.prepare('INSERT INTO bill_lines (id, bill_id, expense_or_asset_account_id, item_name, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const l of priced.lines) ins.run(newId(), id, l.accountId, l.itemName, l.quantity, l.unitPrice, l.subtotal);
      writeAudit(this.db, ctx, 'CREATE', 'BILL', id, undefined, { number, total: priced.total });
      return { billId: id, billNumber: number, journalId: journal.id, total: priced.total };
    })();
  }

  get(ctx: Ctx, id: string): BillDetail { return getDoc(this.db, ctx, 'BILL', id); }
  list(ctx: Ctx, f?: DocFilter): BillRow[] { return listDocs(this.db, ctx, 'BILL', f); }
  void(ctx: Ctx, id: string, reason: string, today: IsoDate): void { voidDoc(this.db, this.reversal, ctx, 'BILL', id, reason, today); }
}
