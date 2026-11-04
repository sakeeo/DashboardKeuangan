import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate, JournalLineInput } from '@shared/types';
import { PaySchema } from '@shared/schemas/settlement';
import { newId } from '@main/utils/id';
import { writeAudit } from '@main/utils/audit';
import { AccountService } from './accounting/account.service';
import { AccountingEngine } from './accounting/engine.service';
import { ReversalService } from './accounting/reversal.service';
import { DOC, computeStatus, type DocKind, type DocStatus } from './billing/shared';
import { FinancialAccountService } from './financial-account.service';

export interface SettlementRow { id: string; date: IsoDate; amount: number; financialAccountName: string; referenceNumber: string | null; reversed: boolean }

export class SettlementService {
  private readonly financial: FinancialAccountService;
  private readonly accounts: AccountService;

  constructor(
    private readonly db: Database.Database,
    private readonly engine: AccountingEngine = new AccountingEngine(db),
    private readonly reversal: ReversalService = new ReversalService(db, engine)
  ) {
    this.financial = new FinancialAccountService(db);
    this.accounts = new AccountService(db);
  }

  pay(ctx: Ctx, raw: z.input<typeof PaySchema>, today: IsoDate) {
    const input = PaySchema.parse(raw);
    const c = DOC[input.documentType];
    return this.db.transaction(() => {
      const doc = this.db.prepare(`SELECT * FROM ${c.table} WHERE business_id = ? AND id = ?`).get(ctx.businessId, input.documentId) as any;
      if (!doc) throw new AppError('NOT_FOUND', 'Dokumen tidak ditemukan', { id: input.documentId });
      if (doc.status === 'VOID') throw new AppError('INVALID_DOCUMENT_STATE', 'Dokumen sudah dibatalkan');
      if (input.date < doc[c.dateCol]) throw new AppError('VALIDATION_ERROR', 'Tanggal pembayaran tidak boleh sebelum tanggal dokumen');
      const remaining = doc.total_amount - doc.paid_amount;
      if (input.amount > remaining) throw new AppError('OVERPAYMENT_NOT_ALLOWED', 'Jumlah melebihi sisa tagihan', { remaining, amount: input.amount });
      const fa = this.financial.getById(ctx, input.financialAccountId);
      if (!fa.isActive) throw new AppError('VALIDATION_ERROR', 'Rekening nonaktif tidak bisa dipakai');

      const lines: JournalLineInput[] = input.documentType === 'INVOICE'
        ? [{ accountId: fa.accountId, debit: input.amount, credit: 0 }, { accountId: this.accounts.getByCode(ctx, '1301').id, debit: 0, credit: input.amount }]
        : [{ accountId: this.accounts.getByCode(ctx, '2101').id, debit: input.amount, credit: 0 }, { accountId: fa.accountId, debit: 0, credit: input.amount }];
      const journal = this.engine.post(
        { businessId: ctx.businessId, date: input.date, description: `Pelunasan ${doc[c.numCol]}`, sourceModule: 'SETTLEMENT', createdBy: ctx.userId }, lines);
      const settlementId = newId();
      this.db.prepare(`INSERT INTO settlements (id, business_id, document_type, document_id, payment_date, financial_account_id, amount, reference_number, journal_entry_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(settlementId, ctx.businessId, input.documentType, input.documentId, input.date, input.financialAccountId, input.amount, input.referenceNumber ?? null, journal.id);
      const newPaid = doc.paid_amount + input.amount;
      const newStatus = computeStatus(doc.total_amount, newPaid, doc.due_date, today);
      this.db.prepare(`UPDATE ${c.table} SET paid_amount = ?, status = ? WHERE id = ?`).run(newPaid, newStatus, input.documentId);
      writeAudit(this.db, ctx, 'CREATE', 'SETTLEMENT', settlementId, undefined, { document: doc[c.numCol], amount: input.amount });
      return { settlementId, journalId: journal.id, newStatus: newStatus as DocStatus, remaining: doc.total_amount - newPaid };
    })();
  }

  list(ctx: Ctx, documentType: DocKind, documentId: string): SettlementRow[] {
    const rows = this.db.prepare(`SELECT s.*, fa.name AS fa_name, je.status AS j_status FROM settlements s
      JOIN financial_accounts fa ON fa.id = s.financial_account_id JOIN journal_entries je ON je.id = s.journal_entry_id
      WHERE s.business_id = ? AND s.document_type = ? AND s.document_id = ? ORDER BY s.payment_date, s.rowid`).all(ctx.businessId, documentType, documentId) as any[];
    return rows.map((r) => ({ id: r.id, date: r.payment_date, amount: r.amount, financialAccountName: r.fa_name, referenceNumber: r.reference_number, reversed: r.j_status === 'REVERSED' }));
  }

  reverse(ctx: Ctx, settlementId: string, reason: string, today: IsoDate): void {
    this.db.transaction(() => {
      const s = this.db.prepare('SELECT * FROM settlements WHERE business_id = ? AND id = ?').get(ctx.businessId, settlementId) as any;
      if (!s) throw new AppError('NOT_FOUND', 'Pembayaran tidak ditemukan');
      this.reversal.reverseJournalEntry(ctx, s.journal_entry_id, reason, today);
      const c = DOC[s.document_type as DocKind];
      const doc = this.db.prepare(`SELECT * FROM ${c.table} WHERE id = ?`).get(s.document_id) as any;
      const newPaid = doc.paid_amount - s.amount;
      this.db.prepare(`UPDATE ${c.table} SET paid_amount = ?, status = ? WHERE id = ?`).run(newPaid, computeStatus(doc.total_amount, newPaid, doc.due_date, today), s.document_id);
      writeAudit(this.db, ctx, 'REVERSE', 'SETTLEMENT', settlementId, { amount: s.amount }, { reason });
    })();
  }
}
