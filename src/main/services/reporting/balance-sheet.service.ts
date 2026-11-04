import type Database from 'better-sqlite3';
import type { Ctx, IsoDate } from '@shared/types';
import { getMovements } from '../accounting/balances';
import { classifyBalanceSheet, type BalanceSheetGroup } from './classification';
import { section, type ReportLine, type Section } from './types';

export interface BalanceSheet {
  asOf: IsoDate; currentAssets: Section; fixedAssets: Section; totalAssets: number;
  currentLiabilities: Section; longTermLiabilities: Section; totalLiabilities: number;
  equity: Section; totalEquity: number; balanced: boolean;
}

export class BalanceSheetService {
  constructor(private readonly db: Database.Database) {}

  getBalanceSheet(ctx: Ctx, asOf: IsoDate): BalanceSheet {
    const g: Record<BalanceSheetGroup, ReportLine[]> = { CURRENT_ASSET: [], FIXED_ASSET: [], CURRENT_LIABILITY: [], LONG_TERM_LIABILITY: [], EQUITY: [] };
    let earnings = 0;
    for (const m of getMovements(this.db, ctx.businessId, null, asOf)) {
      if (m.type === 'REVENUE') { earnings += m.credit - m.debit; continue; }
      if (m.type === 'EXPENSE') { earnings -= m.debit - m.credit; continue; }
      const amount = m.type === 'ASSET' ? m.debit - m.credit : m.credit - m.debit;
      if (amount === 0) continue;
      g[classifyBalanceSheet(m.code, m.type)].push({ accountId: m.accountId, code: m.code, name: m.name, amount });
    }
    if (earnings !== 0) g.EQUITY.push({ accountId: '', code: '—', name: 'Laba tahun berjalan', amount: earnings });
    const currentAssets = section(g.CURRENT_ASSET); const fixedAssets = section(g.FIXED_ASSET);
    const currentLiabilities = section(g.CURRENT_LIABILITY); const longTermLiabilities = section(g.LONG_TERM_LIABILITY);
    const equity = section(g.EQUITY);
    const totalAssets = currentAssets.total + fixedAssets.total;
    const totalLiabilities = currentLiabilities.total + longTermLiabilities.total;
    return { asOf, currentAssets, fixedAssets, totalAssets, currentLiabilities, longTermLiabilities, totalLiabilities,
      equity, totalEquity: equity.total, balanced: totalAssets === totalLiabilities + equity.total };
  }
}
