import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx, JournalLineInput } from '@shared/types';
import { OpeningBalanceSchema } from '@shared/schemas/opening-balance';
import { newId } from '@main/utils/id';
import { nextNumber } from '@main/utils/numbering';
import { writeAudit } from '@main/utils/audit';
import { AccountingEngine } from './accounting/engine.service';

export function suggestEquity(assetTotal: number, liabilityTotal: number): number {
  return assetTotal - liabilityTotal;
}

export class OpeningBalanceService {
  constructor(private readonly db: Database.Database, private readonly engine: AccountingEngine = new AccountingEngine(db)) {}

  exists(ctx: Ctx): boolean {
    return !!this.db.prepare("SELECT 1 FROM transactions WHERE business_id = ? AND transaction_type = 'OPENING_BALANCE' AND status = 'POSTED' LIMIT 1").get(ctx.businessId);
  }

  post(ctx: Ctx, raw: z.input<typeof OpeningBalanceSchema>): { transactionId: string; journalId: string } {
    const input = OpeningBalanceSchema.parse(raw);
    return this.db.transaction(() => {
      if (this.exists(ctx)) throw new AppError('OPENING_BALANCE_EXISTS', 'Saldo awal sudah pernah dicatat');
      const all = [...input.assets, ...input.liabilities, ...input.equity];
      const ids = [...new Set(all.map((e) => e.accountId))];
      const rows = this.db.prepare(`SELECT id, account_type FROM accounts WHERE business_id = ? AND id IN (${ids.map(() => '?').join(',')})`)
        .all(ctx.businessId, ...ids) as { id: string; account_type: string }[];
      const typeOf = new Map(rows.map((r) => [r.id, r.account_type]));
      const check = (group: { accountId: string }[], type: string) => {
        for (const e of group) {
          if (!typeOf.has(e.accountId)) throw new AppError('ACCOUNT_NOT_FOUND', 'Akun saldo awal tidak ditemukan', { id: e.accountId });
          if (typeOf.get(e.accountId) !== type) throw new AppError('VALIDATION_ERROR', `Akun saldo awal harus bertipe ${type}`, { id: e.accountId });
        }
      };
      check(input.assets, 'ASSET'); check(input.liabilities, 'LIABILITY'); check(input.equity, 'EQUITY');
      const sum = (g: { amount: number }[]) => g.reduce((s, e) => s + e.amount, 0);
      const assets = sum(input.assets); const liabilitiesPlusEquity = sum(input.liabilities) + sum(input.equity);
      if (assets !== liabilitiesPlusEquity) {
        throw new AppError('OPENING_BALANCE_UNBALANCED', 'Saldo awal tidak seimbang', { assets, liabilitiesPlusEquity, diff: assets - liabilitiesPlusEquity });
      }
      const txId = newId();
      const number = nextNumber(this.db, 'transactions', 'transaction_number', ctx.businessId, 'TRX', input.date);
      this.db.prepare(`INSERT INTO transactions (id, business_id, transaction_number, transaction_type, transaction_date, description, total_amount, status, idempotency_key, created_by)
        VALUES (?, ?, ?, 'OPENING_BALANCE', ?, 'Saldo awal', ?, 'POSTED', 'OPENING', ?)`).run(txId, ctx.businessId, number, input.date, assets, ctx.userId);
      const lines: JournalLineInput[] = [
        ...input.assets.map((e) => ({ accountId: e.accountId, debit: e.amount, credit: 0 })),
        ...input.liabilities.map((e) => ({ accountId: e.accountId, debit: 0, credit: e.amount })),
        ...input.equity.map((e) => ({ accountId: e.accountId, debit: 0, credit: e.amount }))
      ];
      const j = this.engine.post({ businessId: ctx.businessId, date: input.date, description: 'Saldo awal', sourceModule: 'TRANSACTION', transactionId: txId, createdBy: ctx.userId }, lines);
      this.db.prepare('UPDATE transactions SET journal_entry_id = ? WHERE id = ?').run(j.id, txId);
      const insLine = this.db.prepare('INSERT INTO transaction_lines (id, transaction_id, account_id, amount) VALUES (?, ?, ?, ?)');
      for (const e of all) insLine.run(newId(), txId, e.accountId, e.amount);
      writeAudit(this.db, ctx, 'CREATE', 'TRANSACTION', txId, undefined, { type: 'OPENING_BALANCE', total: assets });
      return { transactionId: txId, journalId: j.id };
    })();
  }
}
