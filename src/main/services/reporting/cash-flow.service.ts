import type Database from 'better-sqlite3';
import type { CashFlowActivity, Ctx, IsoDate } from '@shared/types';
import { COUNTED_JOURNAL } from '@main/database/sql';

export interface CashFlowLine { label: string; amount: number }
interface Group { lines: CashFlowLine[]; total: number }
export interface CashFlow {
  from: IsoDate; to: IsoDate; openingCash: number; operating: Group; investing: Group; financing: Group;
  netChange: number; closingCash: number; reconciles: boolean;
}

export class CashFlowService {
  constructor(private readonly db: Database.Database) {}

  getCashFlow(ctx: Ctx, from: IsoDate, to: IsoDate): CashFlow {
    const cashIds = new Set(this.db.prepare('SELECT account_id FROM financial_accounts WHERE business_id = ?').pluck().all(ctx.businessId) as string[]);
    const rows = this.db.prepare(`SELECT je.id AS jid, je.journal_date AS date, jl.account_id AS acc, jl.debit AS d, jl.credit AS c,
        a.name AS name, a.code AS code, a.cash_flow_activity AS act,
        (t.transaction_type = 'OPENING_BALANCE') AS is_opening
      FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id JOIN accounts a ON a.id = jl.account_id
      LEFT JOIN transactions t ON t.id = je.transaction_id
      WHERE je.business_id = ? AND je.journal_date <= ? AND ${COUNTED_JOURNAL}
      ORDER BY je.journal_date, je.journal_number, jl.rowid`).all(ctx.businessId, to) as any[];

    const byJournal = new Map<string, any[]>();
    for (const r of rows) { const l = byJournal.get(r.jid); if (l) l.push(r); else byJournal.set(r.jid, [r]); }

    let beforeCash = 0; let openingInRange = 0; let closingCash = 0;
    const buckets: Record<'OPERATING' | 'INVESTING' | 'FINANCING', Map<string, { code: string; amount: number }>> =
      { OPERATING: new Map(), INVESTING: new Map(), FINANCING: new Map() };

    for (const lines of byJournal.values()) {
      const date: string = lines[0].date;
      const cashDelta = lines.filter((l) => cashIds.has(l.acc)).reduce((s, l) => s + l.d - l.c, 0);
      closingCash += cashDelta;
      if (date < from) { beforeCash += cashDelta; continue; }
      if (lines[0].is_opening === 1) { openingInRange += cashDelta; continue; }
      const others = lines.filter((l) => !cashIds.has(l.acc));
      if (others.length === lines.length || others.length === 0) continue;    // tanpa kas, atau transfer kas↔kas
      for (const l of others) {
        const act: CashFlowActivity = l.act === 'NONE' ? 'OPERATING' : l.act;
        const key = l.name as string;
        const bucket = buckets[act as 'OPERATING' | 'INVESTING' | 'FINANCING'];
        const cur = bucket.get(key) ?? { code: l.code, amount: 0 };
        cur.amount += l.c - l.d;
        bucket.set(key, cur);
      }
    }

    const group = (m: Map<string, { code: string; amount: number }>): Group => {
      const lines = [...m].filter(([, v]) => v.amount !== 0).sort((a, b) => a[1].code.localeCompare(b[1].code)).map(([label, v]) => ({ label, amount: v.amount }));
      return { lines, total: lines.reduce((s, l) => s + l.amount, 0) };
    };
    const operating = group(buckets.OPERATING); const investing = group(buckets.INVESTING); const financing = group(buckets.FINANCING);
    const openingCash = beforeCash + openingInRange;
    const netChange = operating.total + investing.total + financing.total;
    return { from, to, openingCash, operating, investing, financing, netChange, closingCash, reconciles: openingCash + netChange === closingCash };
  }
}
