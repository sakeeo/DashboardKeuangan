import type Database from 'better-sqlite3';
import type { Ctx, IsoDate } from '@shared/types';
import { presetRange, previousRange } from '@shared/period';
import { monthRange } from '@main/utils/date';
import { getMovements } from './accounting/balances';
import type { AgingService, AttentionItem } from './billing/aging.service';
import type { BudgetRow, BudgetService } from './budget.service';
import type { FinancialAccountService } from './financial-account.service';
import type { TransactionListRow, TransactionService } from './transaction.service';

export type DashboardPreset = 'hari' | 'minggu' | 'bulan' | 'tahun';

export interface DashboardSummary {
  preset: DashboardPreset; range: { from: IsoDate; to: IsoDate };
  cash: { total: number; accounts: { id: string; name: string; kind: string; balance: number }[] };
  income: number; expense: number; profit: number; marginPct: number; deltaPct: number | null;
  receivables: { outstanding: number; overdueCount: number }; payables: { outstanding: number; overdueCount: number };
  attention: AttentionItem[]; recent: TransactionListRow[];
  trend: { month: string; income: number; expense: number }[]; budgetAlerts: BudgetRow[];
}

interface Deps { financial: FinancialAccountService; aging: AgingService; transactions: TransactionService; budget: BudgetService }

const shiftMonth = (key: string, delta: number): string => {
  const [y, m] = key.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
};

export class DashboardService {
  constructor(private readonly db: Database.Database, private readonly deps: Deps) {}

  private totals(businessId: string, from: IsoDate, to: IsoDate): { income: number; expense: number } {
    let income = 0; let expense = 0;
    for (const m of getMovements(this.db, businessId, from, to, { excludeSources: ['CLOSING'] })) {
      if (m.type === 'REVENUE') income += m.credit - m.debit;
      else if (m.type === 'EXPENSE') expense += m.debit - m.credit;
    }
    return { income, expense };
  }

  private open(ctx: Ctx, table: 'invoices' | 'bills', today: IsoDate): { outstanding: number; overdueCount: number } {
    const r = this.db.prepare(`SELECT COALESCE(SUM(total_amount - paid_amount), 0) AS o, COALESCE(SUM(CASE WHEN due_date < ? THEN 1 ELSE 0 END), 0) AS c
      FROM ${table} WHERE business_id = ? AND status <> 'VOID' AND total_amount > paid_amount`).get(today, ctx.businessId) as { o: number; c: number };
    return { outstanding: r.o, overdueCount: r.c };
  }

  getSummary(ctx: Ctx, preset: DashboardPreset, today: IsoDate): DashboardSummary {
    const start = this.db.prepare('SELECT fiscal_year_start FROM businesses WHERE id = ?').pluck().get(ctx.businessId) as number;
    const range = presetRange(preset, today, start);
    const prev = previousRange(preset, today, start);
    const cur = this.totals(ctx.businessId, range.from, range.to);
    const before = this.totals(ctx.businessId, prev.from, prev.to);
    const profit = cur.income - cur.expense;
    const prevProfit = before.income - before.expense;
    const accounts = this.deps.financial.list(ctx).map((a) => ({ id: a.id, name: a.name, kind: a.kind, balance: a.balance }));

    const thisMonth = today.slice(0, 7);
    const trend = [5, 4, 3, 2, 1, 0].map((back) => {
      const month = shiftMonth(thisMonth, -back);
      const r = monthRange(month);
      return { month, ...this.totals(ctx.businessId, r.start, r.end) };
    });

    return {
      preset, range,
      cash: { total: accounts.reduce((s, a) => s + a.balance, 0), accounts },
      income: cur.income, expense: cur.expense, profit,
      marginPct: cur.income > 0 ? Math.round((profit * 100) / cur.income) : 0,
      deltaPct: prevProfit > 0 ? Math.round(((profit - prevProfit) * 100) / prevProfit) : null,
      receivables: this.open(ctx, 'invoices', today), payables: this.open(ctx, 'bills', today),
      attention: this.deps.aging.listAttention(ctx, today).slice(0, 5),
      recent: this.deps.transactions.list(ctx, { status: 'POSTED', limit: 5 }).rows,
      trend,
      budgetAlerts: this.deps.budget.getBudgetVsActual(ctx, thisMonth).filter((b) => b.level !== 'OK').slice(0, 3)
    };
  }
}
