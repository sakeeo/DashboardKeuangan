import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';
import { SetBudgetSchema } from '@shared/schemas/budget';
import { newId } from '@main/utils/id';
import { monthRange } from '@main/utils/date';
import { getMovements } from './accounting/balances';

export type BudgetLevel = 'OK' | 'WARN' | 'OVER';
export interface BudgetRow {
  accountId: string; code: string; name: string; budget: number; actual: number; remaining: number; percent: number; level: BudgetLevel;
}

export class BudgetService {
  constructor(private readonly db: Database.Database) {}

  set(ctx: Ctx, raw: z.input<typeof SetBudgetSchema>): void {
    const i = SetBudgetSchema.parse(raw);
    const type = this.db.prepare('SELECT account_type FROM accounts WHERE business_id = ? AND id = ?').pluck().get(ctx.businessId, i.accountId);
    if (type !== 'EXPENSE') throw new AppError('VALIDATION_ERROR', 'Anggaran hanya untuk akun beban');
    this.db.prepare(`INSERT INTO budgets (id, business_id, account_id, period_key, amount) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(business_id, account_id, period_key) DO UPDATE SET amount = excluded.amount`).run(newId(), ctx.businessId, i.accountId, i.periodKey, i.amount);
  }

  remove(ctx: Ctx, accountId: string, periodKey: string): void {
    this.db.prepare('DELETE FROM budgets WHERE business_id = ? AND account_id = ? AND period_key = ?').run(ctx.businessId, accountId, periodKey);
  }

  getBudgetVsActual(ctx: Ctx, periodKey: string): BudgetRow[] {
    const range = /^\d{4}$/.test(periodKey) ? { start: `${periodKey}-01-01`, end: `${periodKey}-12-31` } : monthRange(periodKey);
    const actual = new Map(getMovements(this.db, ctx.businessId, range.start, range.end).map((m) => [m.accountId, m.debit - m.credit]));
    const rows = this.db.prepare(`SELECT b.account_id, b.amount, a.code, a.name FROM budgets b JOIN accounts a ON a.id = b.account_id
      WHERE b.business_id = ? AND b.period_key = ? ORDER BY a.code`).all(ctx.businessId, periodKey) as any[];
    return rows.map((r): BudgetRow => {
      const act = actual.get(r.account_id) ?? 0;
      const budget = r.amount;
      const level: BudgetLevel = (budget === 0 ? act > 0 : act >= budget) ? 'OVER' : act * 100 >= budget * 80 ? 'WARN' : 'OK';
      const percent = budget === 0 ? (act > 0 ? 100 : 0) : Math.round((act * 100) / budget);
      return { accountId: r.account_id, code: r.code, name: r.name, budget, actual: act, remaining: Math.max(0, budget - act), percent, level };
    });
  }
}
