import type Database from 'better-sqlite3';
import type { AccountType, CashFlowActivity, IsoDate, SourceModule } from '@shared/types';
import { COUNTED_JOURNAL } from '@main/database/sql';

export interface AccountMovement {
  accountId: string; code: string; name: string; type: AccountType; normal: 'DEBIT' | 'CREDIT';
  cashFlowActivity: CashFlowActivity; debit: number; credit: number;
}

/** Mutasi debit/kredit per akun (semua akun, termasuk nol). from=null berarti sejak awal. */
export function getMovements(
  db: Database.Database, businessId: string, from: IsoDate | null, to: IsoDate,
  opts: { excludeSources?: SourceModule[] } = {}
): AccountMovement[] {
  const params: unknown[] = [businessId, to];
  let fromClause = '';
  if (from !== null) { fromClause = ' AND je.journal_date >= ?'; params.push(from); }
  let sourceClause = '';
  const ex = opts.excludeSources ?? [];
  if (ex.length) { sourceClause = ` AND je.source_module NOT IN (${ex.map(() => '?').join(',')})`; params.push(...ex); }
  params.push(businessId);
  const rows = db.prepare(`
    SELECT a.id, a.code, a.name, a.account_type, a.normal_balance, a.cash_flow_activity,
           COALESCE(SUM(t.d), 0) AS d, COALESCE(SUM(t.c), 0) AS c
    FROM accounts a
    LEFT JOIN (
      SELECT jl.account_id, jl.debit AS d, jl.credit AS c
      FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
      WHERE je.business_id = ? AND je.journal_date <= ?${fromClause} AND ${COUNTED_JOURNAL}${sourceClause}
    ) t ON t.account_id = a.id
    WHERE a.business_id = ? GROUP BY a.id ORDER BY a.code
  `).all(...params) as any[];
  return rows.map((r) => ({
    accountId: r.id, code: r.code, name: r.name, type: r.account_type, normal: r.normal_balance,
    cashFlowActivity: r.cash_flow_activity, debit: r.d, credit: r.c
  }));
}
