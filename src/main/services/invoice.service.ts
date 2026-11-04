import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate } from '@shared/types';
import { CreateInvoiceSchema } from '@shared/schemas/invoice';
import { newId } from '@main/utils/id';
import { nextNumber } from '@main/utils/numbering';
import { writeAudit } from '@main/utils/audit';
import { AccountService } from './accounting/account.service';
import { AccountingEngine } from './accounting/engine.service';
import { ReversalService } from './accounting/reversal.service';
import { getDoc, listDocs, voidDoc, type DocDetail, type DocFilter, type DocRow } from './billing/documents';
import { computeStatus, priceLines, sumByAccount } from './billing/shared';

export type InvoiceRow = DocRow;
export type InvoiceDetail = DocDetail;

export class InvoiceService {
  constructor(
    private readonly db: Database.Database,
    private readonly engine: AccountingEngine = new AccountingEngine(db),
    private readonly reversal: ReversalService = new ReversalService(db, engine)
  ) {}

  create(ctx: Ctx, raw: z.input<typeof CreateInvoiceSchema>, today: IsoDate) {
    const input = CreateInvoiceSchema.parse(raw);
    if (input.dueDate < input.date) throw new AppError('VALIDATION_ERROR', 'Jatuh tempo tidak boleh sebelum tanggal faktur');
    return this.db.transaction(() => {
      const party = this.db.prepare('SELECT party_type, is_active FROM parties WHERE business_id = ? AND id = ?').get(ctx.businessId, input.partyId) as any;
      if (!party || party.is_active !== 1 || party.party_type === 'VENDOR') throw new AppError('VALIDATION_ERROR', 'Pilih pelanggan yang aktif');
      const ids = [...new Set(input.lines.map((l) => l.revenueAccountId))];
      const types = this.db.prepare(`SELECT id, account_type FROM accounts WHERE business_id = ? AND id IN (${ids.map(() => '?').join(',')})`).all(ctx.businessId, ...ids) as any[];
      if (types.length !== ids.length || types.some((t) => t.account_type !== 'REVENUE')) throw new AppError('VALIDATION_ERROR', 'Akun baris faktur harus akun pendapatan');

      const priced = priceLines(input.lines.map((l) => ({ accountId: l.revenueAccountId, itemName: l.itemName, quantity: l.quantity, unitPrice: l.unitPrice })));
      const id = newId();
      const number = nextNumber(this.db, 'invoices', 'invoice_number', ctx.businessId, 'INV', input.date);
      this.db.prepare(`INSERT INTO invoices (id, business_id, party_id, invoice_number, invoice_date, due_date, total_amount, paid_amount, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`).run(id, ctx.businessId, input.partyId, number, input.date, input.dueDate, priced.total, computeStatus(priced.total, 0, input.dueDate, today), input.notes ?? null);
      const piutang = new AccountService(this.db).getByCode(ctx, '1301');
      const journal = this.engine.post(
        { businessId: ctx.businessId, date: input.date, description: `Faktur ${number}`, sourceModule: 'INVOICE', createdBy: ctx.userId },
        [{ accountId: piutang.id, debit: priced.total, credit: 0 },
          ...sumByAccount(priced.lines.map((l) => ({ accountId: l.accountId, subtotal: l.subtotal }))).map((a) => ({ accountId: a.accountId, debit: 0, credit: a.amount }))]);
      this.db.prepare('UPDATE invoices SET journal_entry_id = ? WHERE id = ?').run(journal.id, id);
      const ins = this.db.prepare('INSERT INTO invoice_lines (id, invoice_id, revenue_account_id, item_name, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const l of priced.lines) ins.run(newId(), id, l.accountId, l.itemName, l.quantity, l.unitPrice, l.subtotal);
      writeAudit(this.db, ctx, 'CREATE', 'INVOICE', id, undefined, { number, total: priced.total });
      return { invoiceId: id, invoiceNumber: number, journalId: journal.id, total: priced.total };
    })();
  }

  get(ctx: Ctx, id: string): InvoiceDetail { return getDoc(this.db, ctx, 'INVOICE', id); }
  list(ctx: Ctx, f?: DocFilter): InvoiceRow[] { return listDocs(this.db, ctx, 'INVOICE', f); }
  void(ctx: Ctx, id: string, reason: string, today: IsoDate): void { voidDoc(this.db, this.reversal, ctx, 'INVOICE', id, reason, today); }
}
