import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate } from '@shared/types';
import { COUNTED_JOURNAL } from '@main/database/sql';

export interface StatementRow {
  lineId: string; date: IsoDate; journalNumber: string; description: string; debit: number; credit: number; cleared: boolean;
}

export class ReconciliationService {
  constructor(private readonly db: Database.Database) {}

  getStatement(ctx: Ctx, financialAccountId: string, from: IsoDate, to: IsoDate): StatementRow[] {
    const rows = this.db.prepare(`SELECT jl.id AS lineId, je.journal_date AS date, je.journal_number AS num, je.description AS descr,
        jl.debit AS d, jl.credit AS c, (rm.journal_line_id IS NOT NULL) AS cleared
      FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
      JOIN financial_accounts fa ON fa.account_id = jl.account_id
      LEFT JOIN reconciliation_marks rm ON rm.journal_line_id = jl.id
      WHERE je.business_id = ? AND fa.id = ? AND je.journal_date >= ? AND je.journal_date <= ? AND ${COUNTED_JOURNAL}
      ORDER BY je.journal_date, je.journal_number, jl.rowid`).all(ctx.businessId, financialAccountId, from, to) as any[];
    return rows.map((r) => ({ lineId: r.lineId, date: r.date, journalNumber: r.num, description: r.descr, debit: r.d, credit: r.c, cleared: r.cleared === 1 }));
  }

  mark(ctx: Ctx, financialAccountId: string, lineIds: string[]): void {
    this.db.transaction(() => {
      const owns = this.db.prepare(`SELECT 1 FROM journal_lines jl JOIN financial_accounts fa ON fa.account_id = jl.account_id
        WHERE jl.id = ? AND fa.id = ? AND fa.business_id = ?`);
      const ins = this.db.prepare('INSERT OR IGNORE INTO reconciliation_marks (journal_line_id, financial_account_id, cleared_by) VALUES (?, ?, ?)');
      for (const id of lineIds) {
        if (!owns.get(id, financialAccountId, ctx.businessId)) throw new AppError('VALIDATION_ERROR', 'Baris bukan milik rekening ini', { lineId: id });
        ins.run(id, financialAccountId, ctx.userId);
      }
    })();
  }

  unmark(ctx: Ctx, financialAccountId: string, lineIds: string[]): void {
    const del = this.db.prepare('DELETE FROM reconciliation_marks WHERE journal_line_id = ? AND financial_account_id = ?');
    this.db.transaction(() => { for (const id of lineIds) del.run(id, financialAccountId); })();
  }

  summary(ctx: Ctx, financialAccountId: string, statementBalance: number, asOf: IsoDate) {
    const base = `FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
      JOIN financial_accounts fa ON fa.account_id = jl.account_id`;
    const where = `je.business_id = ? AND fa.id = ? AND je.journal_date <= ? AND ${COUNTED_JOURNAL}`;
    const book = this.db.prepare(`SELECT COALESCE(SUM(jl.debit) - SUM(jl.credit), 0) ${base} WHERE ${where}`).pluck().get(ctx.businessId, financialAccountId, asOf) as number;
    const cleared = this.db.prepare(`SELECT COALESCE(SUM(jl.debit) - SUM(jl.credit), 0) ${base}
      JOIN reconciliation_marks rm ON rm.journal_line_id = jl.id WHERE ${where}`).pluck().get(ctx.businessId, financialAccountId, asOf) as number;
    return { bookBalance: book, clearedBalance: cleared, difference: statementBalance - cleared };
  }
}
