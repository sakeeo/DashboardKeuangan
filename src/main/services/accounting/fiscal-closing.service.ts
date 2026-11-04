import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, JournalLineInput } from '@shared/types';
import { fiscalYearRange } from '@shared/period';
import { newId } from '@main/utils/id';
import { writeAudit } from '@main/utils/audit';
import { AccountService } from './account.service';
import { AccountingEngine } from './engine.service';
import { PeriodService } from './period.service';
import { getMovements } from './balances';

export interface FiscalClosingRow { fiscalYear: number; closedAt: string; retainedEarningsAmount: number; closingJournalId: string }

export class FiscalClosingService {
  constructor(
    private readonly db: Database.Database,
    private readonly engine: AccountingEngine = new AccountingEngine(db),
    private readonly periods: PeriodService = new PeriodService(db)
  ) {}

  closeFiscalYear(ctx: Ctx, fiscalYear: number): { closingJournalId: string; retainedEarningsAmount: number } {
    return this.db.transaction(() => {
      const start = this.db.prepare('SELECT fiscal_year_start FROM businesses WHERE id = ?').pluck().get(ctx.businessId) as number;
      const range = fiscalYearRange(fiscalYear, start);
      if (this.db.prepare('SELECT 1 FROM fiscal_year_closings WHERE business_id = ? AND fiscal_year = ?').get(ctx.businessId, fiscalYear)) {
        throw new AppError('INVALID_DOCUMENT_STATE', `Tahun buku ${fiscalYear} sudah ditutup`);
      }
      const lines: JournalLineInput[] = [];
      let profit = 0;
      for (const m of getMovements(this.db, ctx.businessId, range.from, range.to, { excludeSources: ['CLOSING'] })) {
        if (m.type === 'REVENUE') {
          const net = m.credit - m.debit; profit += net;
          if (net > 0) lines.push({ accountId: m.accountId, debit: net, credit: 0 });
          else if (net < 0) lines.push({ accountId: m.accountId, debit: 0, credit: -net });
        } else if (m.type === 'EXPENSE') {
          const net = m.debit - m.credit; profit -= net;
          if (net > 0) lines.push({ accountId: m.accountId, debit: 0, credit: net });
          else if (net < 0) lines.push({ accountId: m.accountId, debit: -net, credit: 0 });
        }
      }
      if (lines.length === 0) throw new AppError('VALIDATION_ERROR', 'Tidak ada saldo untung/rugi yang perlu ditutup pada tahun ini');
      const retained = new AccountService(this.db).getByCode(ctx, '3301');
      if (profit > 0) lines.push({ accountId: retained.id, debit: 0, credit: profit });
      else if (profit < 0) lines.push({ accountId: retained.id, debit: -profit, credit: 0 });

      const j = this.engine.post(
        { businessId: ctx.businessId, date: range.to, description: `Jurnal penutup tahun buku ${fiscalYear}`, sourceModule: 'CLOSING', createdBy: ctx.userId }, lines);
      this.db.prepare(`INSERT INTO fiscal_year_closings (id, business_id, fiscal_year, closed_by, retained_earnings_amount, closing_journal_entry_id)
        VALUES (?, ?, ?, ?, ?, ?)`).run(newId(), ctx.businessId, fiscalYear, ctx.userId, profit, j.id);
      let [y, m] = range.from.split('-').map(Number);
      const [ey, em] = range.to.split('-').map(Number);
      while (y < ey || (y === ey && m <= em)) {
        this.periods.lock(ctx, `${y}-${String(m).padStart(2, '0')}`);
        if (m === 12) { y++; m = 1; } else m++;
      }
      writeAudit(this.db, ctx, 'LOCK_PERIOD', 'FISCAL_YEAR', String(fiscalYear), undefined, { retained: profit });
      return { closingJournalId: j.id, retainedEarningsAmount: profit };
    })();
  }

  list(ctx: Ctx): FiscalClosingRow[] {
    return (this.db.prepare('SELECT * FROM fiscal_year_closings WHERE business_id = ? ORDER BY fiscal_year').all(ctx.businessId) as any[])
      .map((r) => ({ fiscalYear: r.fiscal_year, closedAt: r.closed_at, retainedEarningsAmount: r.retained_earnings_amount, closingJournalId: r.closing_journal_entry_id }));
  }
}
