import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate, SourceModule } from '@shared/types';
import { newId } from '@main/utils/id';
import { writeAudit } from '@main/utils/audit';
import { AccountingEngine } from './engine.service';

export class ReversalService {
  constructor(private readonly db: Database.Database, private readonly engine: AccountingEngine = new AccountingEngine(db)) {}

  reverseJournalEntry(ctx: Ctx, originalJournalId: string, reason: string, reversalDate: IsoDate) {
    if (!reason.trim()) throw new AppError('VALIDATION_ERROR', 'Alasan pembalikan wajib diisi');
    return this.db.transaction(() => {
      const orig = this.db.prepare('SELECT * FROM journal_entries WHERE id = ? AND business_id = ?').get(originalJournalId, ctx.businessId) as any;
      if (!orig) throw new AppError('NOT_FOUND', 'Jurnal tidak ditemukan');
      if (this.db.prepare('SELECT 1 FROM journal_entry_reversals WHERE reversal_journal_id = ?').get(orig.id)) {
        throw new AppError('NOT_REVERSIBLE', 'Jurnal pembalik tidak dapat dibalik lagi');
      }
      if (orig.status === 'REVERSED' || this.db.prepare('SELECT 1 FROM journal_entry_reversals WHERE original_journal_id = ?').get(orig.id)) {
        throw new AppError('ALREADY_REVERSED', 'Jurnal sudah pernah dibalik');
      }
      const lines = this.db.prepare('SELECT account_id, debit, credit, description FROM journal_lines WHERE journal_entry_id = ? ORDER BY rowid').all(orig.id) as any[];
      const posted = this.engine.post(
        { businessId: ctx.businessId, date: reversalDate, description: `Pembalik ${orig.journal_number}: ${reason.trim()}`,
          sourceModule: orig.source_module as SourceModule, transactionId: orig.transaction_id, createdBy: ctx.userId },
        lines.map((l) => ({ accountId: l.account_id, debit: l.credit, credit: l.debit, description: l.description ?? undefined })));
      this.db.prepare("UPDATE journal_entries SET status = 'REVERSED' WHERE id = ?").run(orig.id);
      this.db.prepare(`INSERT INTO journal_entry_reversals (id, business_id, original_journal_id, reversal_journal_id, reversal_reason, reversed_by)
        VALUES (?, ?, ?, ?, ?, ?)`).run(newId(), ctx.businessId, orig.id, posted.id, reason.trim(), ctx.userId);
      writeAudit(this.db, ctx, 'REVERSE', 'JOURNAL', orig.id, { status: 'POSTED' }, { status: 'REVERSED', reversalId: posted.id, reason: reason.trim() });
      return { originalId: orig.id as string, reversalId: posted.id, journalNumber: posted.journalNumber };
    })();
  }
}
