import type Database from 'better-sqlite3';
import type { Ctx, IsoDate } from '@shared/types';
import { getMovements } from '../accounting/balances';
import { classifyProfitLoss, type ProfitLossGroup } from './classification';
import { section, type ReportLine, type Section } from './types';

export interface ProfitLoss {
  from: IsoDate; to: IsoDate; revenue: Section; cogs: Section; grossProfit: number; opex: Section;
  operatingProfit: number; otherIncome: Section; otherExpense: Section; netProfit: number;
}

export class ProfitLossService {
  constructor(private readonly db: Database.Database) {}

  getProfitAndLoss(ctx: Ctx, from: IsoDate, to: IsoDate): ProfitLoss {
    const groups: Record<ProfitLossGroup, ReportLine[]> = { REVENUE: [], COGS: [], OPEX: [], OTHER_INCOME: [], OTHER_EXPENSE: [] };
    for (const m of getMovements(this.db, ctx.businessId, from, to, { excludeSources: ['CLOSING'] })) {
      if (m.type !== 'REVENUE' && m.type !== 'EXPENSE') continue;
      const amount = m.type === 'REVENUE' ? m.credit - m.debit : m.debit - m.credit;
      if (amount === 0) continue;
      groups[classifyProfitLoss(m.code)].push({ accountId: m.accountId, code: m.code, name: m.name, amount });
    }
    const revenue = section(groups.REVENUE); const cogs = section(groups.COGS); const opex = section(groups.OPEX);
    const otherIncome = section(groups.OTHER_INCOME); const otherExpense = section(groups.OTHER_EXPENSE);
    const grossProfit = revenue.total - cogs.total;
    const operatingProfit = grossProfit - opex.total;
    return { from, to, revenue, cogs, grossProfit, opex, operatingProfit, otherIncome, otherExpense,
      netProfit: operatingProfit + otherIncome.total - otherExpense.total };
  }
}
