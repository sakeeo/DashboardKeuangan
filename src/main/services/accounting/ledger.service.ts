import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate } from '@shared/types';
import { COUNTED_JOURNAL } from '@main/database/sql';
import { getMovements } from './balances';

export interface LedgerRow { journalId: string; date: IsoDate; journalNumber: string; description: string; debit: number; credit: number; balance: number }
export interface LedgerResult {
  account: { id: string; code: string; name: string; normal: 'DEBIT' | 'CREDIT' };
  opening: number; rows: LedgerRow[]; closing: number;
}
export interface TrialBalanceRow { accountId: string; code: string; name: string; debitBalance: number; creditBalance: number }
export interface TrialBalance { asOf: IsoDate; rows: TrialBalanceRow[]; totalDebit: number; totalCredit: number; balanced: boolean }

export class LedgerService {
  constructor(private readonly db: Database.Database) {}

  getLedger(ctx: Ctx, accountId: string, from: IsoDate, to: IsoDate): LedgerResult {
    const acc = this.db.prepare('SELECT id, code, name, normal_balance FROM accounts WHERE business_id = ? AND id = ?').get(ctx.businessId, accountId) as any;
    if (!acc) throw new AppError('ACCOUNT_NOT_FOUND', 'Akun tidak ditemukan', { accountId });
    const sign = (d: number, c: number) => (acc.normal_balance === 'DEBIT' ? d - c : c - d);
    const before = this.db.prepare(`SELECT COALESCE(SUM(jl.debit), 0) AS d, COALESCE(SUM(jl.credit), 0) AS c
      FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
      WHERE je.business_id = ? AND jl.account_id = ? AND je.journal_date < ? AND ${COUNTED_JOURNAL}`).get(ctx.businessId, accountId, from) as { d: number; c: number };
    const opening = sign(before.d, before.c);
    const lines = this.db.prepare(`SELECT je.id AS jid, je.journal_date AS date, je.journal_number AS num, je.description AS descr, jl.debit AS d, jl.credit AS c
      FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
      WHERE je.business_id = ? AND jl.account_id = ? AND je.journal_date >= ? AND je.journal_date <= ? AND ${COUNTED_JOURNAL}
      ORDER BY je.journal_date, je.journal_number, jl.rowid`).all(ctx.businessId, accountId, from, to) as any[];
    let balance = opening;
    const rows = lines.map((l): LedgerRow => {
      balance += sign(l.d, l.c);
      return { journalId: l.jid, date: l.date, journalNumber: l.num, description: l.descr, debit: l.d, credit: l.c, balance };
    });
    return { account: { id: acc.id, code: acc.code, name: acc.name, normal: acc.normal_balance }, opening, rows, closing: balance };
  }

  getTrialBalance(ctx: Ctx, asOf: IsoDate): TrialBalance {
    const rows: TrialBalanceRow[] = [];
    for (const m of getMovements(this.db, ctx.businessId, null, asOf)) {
      const net = m.debit - m.credit;
      if (net === 0) continue;
      rows.push({ accountId: m.accountId, code: m.code, name: m.name, debitBalance: net > 0 ? net : 0, creditBalance: net < 0 ? -net : 0 });
    }
    const totalDebit = rows.reduce((s, r) => s + r.debitBalance, 0);
    const totalCredit = rows.reduce((s, r) => s + r.creditBalance, 0);
    return { asOf, rows, totalDebit, totalCredit, balanced: totalDebit === totalCredit };
  }
}
