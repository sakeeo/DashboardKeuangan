import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';
import { CreateFinancialAccountSchema, type AccountKind } from '@shared/schemas/financial-account';
import { newId } from '@main/utils/id';
import { AccountService } from './accounting/account.service';

export interface FinancialAccountRow {
  id: string; name: string; kind: AccountKind; accountId: string; accountCode: string;
  accountNumber: string | null; bankName: string | null; isActive: boolean; balance: number;
}

const SELECT = `SELECT fa.*, a.code AS account_code,
  COALESCE((SELECT SUM(jl.debit) - SUM(jl.credit) FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
            WHERE jl.account_id = fa.account_id AND je.business_id = fa.business_id AND je.status IN ('POSTED','REVERSED')), 0) AS balance
  FROM financial_accounts fa JOIN accounts a ON a.id = fa.account_id`;

const map = (r: any): FinancialAccountRow => ({
  id: r.id, name: r.name, kind: r.account_kind, accountId: r.account_id, accountCode: r.account_code,
  accountNumber: r.account_number, bankName: r.bank_name, isActive: r.is_active === 1, balance: r.balance
});

export class FinancialAccountService {
  constructor(private readonly db: Database.Database, private readonly accounts: AccountService = new AccountService(db)) {}

  create(ctx: Ctx, raw: z.input<typeof CreateFinancialAccountSchema>): FinancialAccountRow {
    const input = CreateFinancialAccountSchema.parse(raw);
    return this.db.transaction(() => {
      let accountId: string;
      if (input.existingAccountCode) {
        const acc = this.accounts.getByCode(ctx, input.existingAccountCode);
        if (acc.type !== 'ASSET') throw new AppError('VALIDATION_ERROR', 'Rekening harus tertaut ke akun aset');
        if (this.db.prepare('SELECT 1 FROM financial_accounts WHERE account_id = ?').get(acc.id)) {
          throw new AppError('VALIDATION_ERROR', 'Akun itu sudah dipakai rekening lain');
        }
        accountId = acc.id;
      } else {
        const [lo, hi] = input.kind === 'CASH' ? [1103, 1199] : [1204, 1299];
        const used = new Set(this.db.prepare('SELECT code FROM accounts WHERE business_id = ? AND code BETWEEN ? AND ?')
          .pluck().all(ctx.businessId, String(lo), String(hi)) as string[]);
        let code: string | null = null;
        for (let c = lo; c <= hi; c++) if (!used.has(String(c))) { code = String(c); break; }
        if (!code) throw new AppError('VALIDATION_ERROR', 'Kode akun untuk jenis rekening ini sudah habis');
        accountId = this.accounts.create(ctx, { code, name: input.name, type: 'ASSET', cashFlowActivity: 'NONE' }).id;
      }
      const id = newId();
      this.db.prepare(`INSERT INTO financial_accounts (id, business_id, name, account_id, account_kind, account_number, bank_name)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(id, ctx.businessId, input.name, accountId, input.kind, input.accountNumber ?? null, input.bankName ?? null);
      return this.getById(ctx, id);
    })();
  }

  list(ctx: Ctx, opts: { includeInactive?: boolean } = {}): FinancialAccountRow[] {
    return this.db.prepare(`${SELECT} WHERE fa.business_id = ? AND (? = 1 OR fa.is_active = 1) ORDER BY a.code`)
      .all(ctx.businessId, opts.includeInactive ? 1 : 0).map(map);
  }

  getById(ctx: Ctx, id: string): FinancialAccountRow {
    const r = this.db.prepare(`${SELECT} WHERE fa.business_id = ? AND fa.id = ?`).get(ctx.businessId, id);
    if (!r) throw new AppError('NOT_FOUND', 'Rekening tidak ditemukan', { id });
    return map(r);
  }

  rename(ctx: Ctx, id: string, name: string): FinancialAccountRow {
    this.getById(ctx, id);
    this.db.prepare('UPDATE financial_accounts SET name = ? WHERE business_id = ? AND id = ?').run(name.trim(), ctx.businessId, id);
    return this.getById(ctx, id);
  }

  deactivate(ctx: Ctx, id: string): void {
    const fa = this.getById(ctx, id);
    if (fa.balance !== 0) throw new AppError('HAS_OUTSTANDING_BALANCE', 'Rekening masih punya saldo', { balance: fa.balance });
    this.db.prepare('UPDATE financial_accounts SET is_active = 0 WHERE business_id = ? AND id = ?').run(ctx.businessId, id);
  }
}
