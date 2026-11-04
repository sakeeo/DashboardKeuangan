import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, JournalEntryInput, JournalLineInput, PostedJournal } from '@shared/types';
import { newId } from '@main/utils/id';
import { nextNumber } from '@main/utils/numbering';
import { writeAudit } from '@main/utils/audit';
import { assertIsoDate } from '@main/utils/date';
import { PeriodService } from './period.service';

export class AccountingEngine {
  constructor(private readonly db: Database.Database, private readonly periods: PeriodService = new PeriodService(db)) {}

  validateLines(lines: JournalLineInput[]): void {
    if (lines.length < 2) throw new AppError('MIN_LINES', 'Jurnal minimal memiliki dua baris');
    let debit = 0; let credit = 0;
    lines.forEach((l, i) => {
      for (const v of [l.debit, l.credit]) {
        if (typeof v !== 'number' || !Number.isSafeInteger(v)) throw new AppError('INVALID_AMOUNT', 'Nominal harus bilangan bulat Rupiah', { line: i });
        if (v < 0) throw new AppError('NEGATIVE_AMOUNT', 'Nominal tidak boleh negatif', { line: i });
      }
      if ((l.debit > 0) === (l.credit > 0)) {
        throw new AppError('INVALID_AMOUNT', 'Setiap baris harus berisi tepat satu sisi (debit atau kredit) bernilai > 0', { line: i });
      }
      debit += l.debit; credit += l.credit;
    });
    if (debit !== credit) {
      throw new AppError('UNBALANCED_JOURNAL_ERROR', `Jurnal tidak seimbang: debit ${debit}, kredit ${credit}`, { debit, credit, diff: debit - credit });
    }
  }

  post(entry: JournalEntryInput, lines: JournalLineInput[]): PostedJournal {
    assertIsoDate(entry.date);
    this.validateLines(lines);
    return this.db.transaction((): PostedJournal => {
      this.assertAccounts(entry.businessId, lines);
      const ctx: Ctx = { businessId: entry.businessId, userId: entry.createdBy ?? null };
      if (this.periods.ensurePeriod(ctx, entry.date).status === 'LOCKED') {
        throw new AppError('PERIOD_LOCKED', `Periode ${entry.date.slice(0, 7)} sudah dikunci`, { date: entry.date });
      }
      const id = newId();
      const journalNumber = nextNumber(this.db, 'journal_entries', 'journal_number', entry.businessId, 'JRN', entry.date);
      this.db.prepare(`INSERT INTO journal_entries (id, business_id, transaction_id, journal_number, journal_date, description, source_module, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'POSTED')`).run(id, entry.businessId, entry.transactionId ?? null, journalNumber, entry.date, entry.description, entry.sourceModule);
      const ins = this.db.prepare('INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit, description) VALUES (?, ?, ?, ?, ?, ?)');
      for (const l of lines) ins.run(newId(), id, l.accountId, l.debit, l.credit, l.description ?? null);
      writeAudit(this.db, ctx, 'CREATE', 'JOURNAL', id, undefined, { journalNumber, date: entry.date, source: entry.sourceModule });
      return { id, journalNumber };
    })();
  }

  private assertAccounts(businessId: string, lines: JournalLineInput[]): void {
    const ids = [...new Set(lines.map((l) => l.accountId))];
    const rows = this.db.prepare(`SELECT id, is_active FROM accounts WHERE business_id = ? AND id IN (${ids.map(() => '?').join(',')})`)
      .all(businessId, ...ids) as { id: string; is_active: number }[];
    const found = new Map(rows.map((r) => [r.id, r.is_active]));
    for (const id of ids) {
      if (!found.has(id)) throw new AppError('ACCOUNT_NOT_FOUND', 'Akun jurnal tidak ditemukan', { id });
      if (found.get(id) !== 1) throw new AppError('ACCOUNT_INACTIVE', 'Akun jurnal nonaktif', { id });
    }
  }
}
