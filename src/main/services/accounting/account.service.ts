import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { AccountType, CashFlowActivity, Ctx } from '@shared/types';
import { newId } from '@main/utils/id';

export interface AccountRow { id: string; code: string; name: string; type: AccountType; normal: 'DEBIT' | 'CREDIT';
  cashFlowActivity: CashFlowActivity; isSystem: boolean; isActive: boolean }

const TYPE_BY_DIGIT: Record<string, AccountType> = { '1': 'ASSET', '2': 'LIABILITY', '3': 'EQUITY', '4': 'REVENUE', '5': 'EXPENSE', '6': 'EXPENSE', '7': 'REVENUE', '8': 'EXPENSE' };

const map = (r: any): AccountRow => ({ id: r.id, code: r.code, name: r.name, type: r.account_type, normal: r.normal_balance,
  cashFlowActivity: r.cash_flow_activity, isSystem: r.is_system === 1, isActive: r.is_active === 1 });

export class AccountService {
  constructor(private readonly db: Database.Database) {}

  list(ctx: Ctx): AccountRow[] {
    return this.db.prepare('SELECT * FROM accounts WHERE business_id = ? ORDER BY code').all(ctx.businessId).map(map);
  }
  private get(ctx: Ctx, id: string): AccountRow {
    const r = this.db.prepare('SELECT * FROM accounts WHERE business_id = ? AND id = ?').get(ctx.businessId, id);
    if (!r) throw new AppError('ACCOUNT_NOT_FOUND', 'Akun tidak ditemukan', { id });
    return map(r);
  }
  getByCode(ctx: Ctx, code: string): AccountRow {
    const r = this.db.prepare('SELECT * FROM accounts WHERE business_id = ? AND code = ?').get(ctx.businessId, code);
    if (!r) throw new AppError('ACCOUNT_NOT_FOUND', `Akun ${code} tidak ditemukan`, { code });
    return map(r);
  }
  hasHistory(ctx: Ctx, id: string): boolean {
    return !!this.db.prepare(`SELECT 1 FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
      WHERE je.business_id = ? AND jl.account_id = ? LIMIT 1`).get(ctx.businessId, id);
  }
  create(ctx: Ctx, input: { code: string; name: string; type: AccountType; normal?: 'DEBIT' | 'CREDIT'; cashFlowActivity?: CashFlowActivity }): AccountRow {
    if (!/^[1-8]\d{3}$/.test(input.code) || TYPE_BY_DIGIT[input.code[0]] !== input.type) {
      throw new AppError('INVALID_ACCOUNT_CODE', `Kode ${input.code} tidak cocok untuk tipe ${input.type}`);
    }
    return this.db.transaction(() => {
      if (this.db.prepare('SELECT 1 FROM accounts WHERE business_id = ? AND code = ?').get(ctx.businessId, input.code)) {
        throw new AppError('DUPLICATE_ACCOUNT_CODE', `Kode akun ${input.code} sudah dipakai`);
      }
      const id = newId();
      const normal = input.normal ?? (input.type === 'ASSET' || input.type === 'EXPENSE' ? 'DEBIT' : 'CREDIT');
      this.db.prepare(`INSERT INTO accounts (id, business_id, code, name, account_type, normal_balance, cash_flow_activity, is_system)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0)`).run(id, ctx.businessId, input.code, input.name.trim(), input.type, normal, input.cashFlowActivity ?? 'NONE');
      return this.get(ctx, id);
    })();
  }
  rename(ctx: Ctx, id: string, name: string): AccountRow {
    this.get(ctx, id);
    this.db.prepare('UPDATE accounts SET name = ? WHERE business_id = ? AND id = ?').run(name.trim(), ctx.businessId, id);
    return this.get(ctx, id);
  }
  private assertRemovable(ctx: Ctx, a: AccountRow): void {
    if (a.isSystem) throw new AppError('SYSTEM_ACCOUNT_PROTECTED', 'Akun sistem tidak boleh dinonaktifkan atau dihapus');
    if (this.hasHistory(ctx, a.id)) throw new AppError('HAS_OUTSTANDING_BALANCE', 'Akun sudah punya riwayat transaksi');
  }
  setActive(ctx: Ctx, id: string, active: boolean): AccountRow {
    const a = this.get(ctx, id);
    if (!active) this.assertRemovable(ctx, a);
    this.db.prepare('UPDATE accounts SET is_active = ? WHERE business_id = ? AND id = ?').run(active ? 1 : 0, ctx.businessId, id);
    return this.get(ctx, id);
  }
  remove(ctx: Ctx, id: string): void {
    this.assertRemovable(ctx, this.get(ctx, id));
    this.db.prepare('DELETE FROM accounts WHERE business_id = ? AND id = ?').run(ctx.businessId, id);
  }
}
