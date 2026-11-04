import type Database from 'better-sqlite3';
import type { Ctx, IsoDate } from '@shared/types';

export interface JournalListRow {
  id: string; number: string; date: IsoDate; description: string; status: 'POSTED' | 'REVERSED'; sourceModule: string; total: number;
}

const SORT_COLUMNS = { date: 'je.journal_date', number: 'je.journal_number', total: 'total', description: 'je.description' } as const;

export class JournalQueryService {
  constructor(private readonly db: Database.Database) {}

  list(ctx: Ctx, f: { from?: IsoDate; to?: IsoDate; q?: string; limit?: number; offset?: number;
    sort?: { key: 'date' | 'number' | 'total' | 'description'; dir: 'asc' | 'desc' } } = {}): { rows: JournalListRow[]; total: number } {
    const where = ['je.business_id = ?']; const params: unknown[] = [ctx.businessId];
    if (f.from) { where.push('je.journal_date >= ?'); params.push(f.from); }
    if (f.to) { where.push('je.journal_date <= ?'); params.push(f.to); }
    if (f.q) { const like = `%${f.q}%`; where.push('(je.description LIKE ? OR je.journal_number LIKE ?)'); params.push(like, like); }
    const w = where.join(' AND ');
    const order = f.sort && f.sort.key in SORT_COLUMNS
      ? `${SORT_COLUMNS[f.sort.key]} ${f.sort.dir === 'asc' ? 'ASC' : 'DESC'}, je.journal_number DESC`
      : 'je.journal_date DESC, je.journal_number DESC';
    const total = this.db.prepare(`SELECT COUNT(*) FROM journal_entries je WHERE ${w}`).pluck().get(...params) as number;
    const rows = this.db.prepare(`SELECT je.*, (SELECT COALESCE(SUM(debit), 0) FROM journal_lines WHERE journal_entry_id = je.id) AS total
      FROM journal_entries je WHERE ${w} ORDER BY ${order} LIMIT ? OFFSET ?`)
      .all(...params, f.limit ?? 50, f.offset ?? 0) as any[];
    return {
      total,
      rows: rows.map((r) => ({ id: r.id, number: r.journal_number, date: r.journal_date, description: r.description, status: r.status, sourceModule: r.source_module, total: r.total }))
    };
  }

  getLines(ctx: Ctx, journalId: string): { code: string; name: string; debit: number; credit: number }[] {
    return this.db.prepare(`SELECT a.code, a.name, jl.debit, jl.credit FROM journal_lines jl
      JOIN journal_entries je ON je.id = jl.journal_entry_id JOIN accounts a ON a.id = jl.account_id
      WHERE je.business_id = ? AND jl.journal_entry_id = ? ORDER BY jl.rowid`).all(ctx.businessId, journalId) as any[];
  }
}
