import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import { fiscalYearOf } from '@shared/period';
import type { Ctx, IsoDate } from '@shared/types';
import { newId } from '@main/utils/id';
import { writeAudit } from '@main/utils/audit';
import { assertIsoDate, monthRange, periodKeyOf } from '@main/utils/date';

export interface PeriodRow { id: string; periodKey: string; startDate: IsoDate; endDate: IsoDate; status: 'OPEN' | 'LOCKED' }

const map = (r: any): PeriodRow => ({ id: r.id, periodKey: r.period_key, startDate: r.start_date, endDate: r.end_date, status: r.status });

export class PeriodService {
  constructor(private readonly db: Database.Database) {}

  ensurePeriod(ctx: Ctx, date: IsoDate): PeriodRow {
    assertIsoDate(date);
    const key = periodKeyOf(date);
    const row = this.db.prepare('SELECT * FROM accounting_periods WHERE business_id = ? AND period_key = ?').get(ctx.businessId, key);
    if (row) return map(row);
    const { start, end } = monthRange(key);
    const id = newId();
    this.db.prepare(`INSERT INTO accounting_periods (id, business_id, period_key, start_date, end_date, status)
      VALUES (?, ?, ?, ?, ?, 'OPEN')`).run(id, ctx.businessId, key, start, end);
    return { id, periodKey: key, startDate: start, endDate: end, status: 'OPEN' };
  }

  isLocked(ctx: Ctx, date: IsoDate): boolean {
    return this.ensurePeriod(ctx, date).status === 'LOCKED';
  }

  lock(ctx: Ctx, periodKey: string): PeriodRow {
    return this.db.transaction(() => {
      const p = this.ensurePeriod(ctx, `${periodKey}-01`);
      if (p.status === 'LOCKED') return p;
      this.db.prepare("UPDATE accounting_periods SET status = 'LOCKED', locked_at = datetime('now'), locked_by = ? WHERE id = ?").run(ctx.userId, p.id);
      writeAudit(this.db, ctx, 'LOCK_PERIOD', 'PERIOD', p.id, { status: 'OPEN' }, { status: 'LOCKED' });
      return { ...p, status: 'LOCKED' as const };
    })();
  }

  unlock(ctx: Ctx, periodKey: string): PeriodRow {
    return this.db.transaction(() => {
      const p = this.ensurePeriod(ctx, `${periodKey}-01`);
      if (p.status === 'OPEN') return p;
      const start = this.db.prepare('SELECT fiscal_year_start FROM businesses WHERE id = ?').pluck().get(ctx.businessId) as number;
      if (this.db.prepare('SELECT 1 FROM fiscal_year_closings WHERE business_id = ? AND fiscal_year = ?').get(ctx.businessId, fiscalYearOf(periodKey, start))) {
        throw new AppError('PERIOD_LOCKED', 'Tahun buku sudah ditutup, periode tidak bisa dibuka lagi');
      }
      this.db.prepare("UPDATE accounting_periods SET status = 'OPEN', locked_at = NULL, locked_by = NULL WHERE id = ?").run(p.id);
      writeAudit(this.db, ctx, 'UNLOCK_PERIOD', 'PERIOD', p.id, { status: 'LOCKED' }, { status: 'OPEN' });
      return { ...p, status: 'OPEN' as const };
    })();
  }

  list(ctx: Ctx, year: number): PeriodRow[] {
    return this.db.prepare('SELECT * FROM accounting_periods WHERE business_id = ? AND period_key LIKE ? ORDER BY period_key')
      .all(ctx.businessId, `${year}-%`).map(map);
  }
}
