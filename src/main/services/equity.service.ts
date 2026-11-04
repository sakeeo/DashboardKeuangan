import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { Ctx } from '@shared/types';
import { EquityEntrySchema } from '@shared/schemas/equity';
import { AccountService } from './accounting/account.service';
import { AccountingEngine } from './accounting/engine.service';
import { FinancialAccountService } from './financial-account.service';
import { recordSourceTransaction, type SourceTransactionResult } from './transaction.service';

export class EquityService {
  private readonly financial: FinancialAccountService;
  private readonly accounts: AccountService;

  constructor(private readonly db: Database.Database, private readonly engine: AccountingEngine = new AccountingEngine(db)) {
    this.financial = new FinancialAccountService(db);
    this.accounts = new AccountService(db);
  }

  /** Tambah modal: Debit rekening, Kredit Modal Pemilik (3101). */
  injectCapital(ctx: Ctx, raw: z.input<typeof EquityEntrySchema>): SourceTransactionResult {
    const i = EquityEntrySchema.parse(raw);
    return this.db.transaction(() => {
      const fa = this.financial.getById(ctx, i.financialAccountId);
      const modal = this.accounts.getByCode(ctx, '3101');
      return recordSourceTransaction(this.db, this.engine, ctx, {
        type: 'CAPITAL', date: i.date, amount: i.amount, description: i.description ?? 'Tambah modal', idempotencyKey: i.idempotencyKey,
        counterAccountId: modal.id,
        lines: [{ accountId: fa.accountId, debit: i.amount, credit: 0 }, { accountId: modal.id, debit: 0, credit: i.amount }]
      });
    })();
  }

  /** Ambil uang pribadi (prive): Debit Penarikan Pribadi (3201), Kredit rekening. Bukan beban usaha. */
  withdrawDrawings(ctx: Ctx, raw: z.input<typeof EquityEntrySchema>): SourceTransactionResult {
    const i = EquityEntrySchema.parse(raw);
    return this.db.transaction(() => {
      const fa = this.financial.getById(ctx, i.financialAccountId);
      const prive = this.accounts.getByCode(ctx, '3201');
      return recordSourceTransaction(this.db, this.engine, ctx, {
        type: 'DRAWING', date: i.date, amount: i.amount, description: i.description ?? 'Ambil uang pribadi', idempotencyKey: i.idempotencyKey,
        counterAccountId: prive.id,
        lines: [{ accountId: prive.id, debit: i.amount, credit: 0 }, { accountId: fa.accountId, debit: 0, credit: i.amount }]
      });
    })();
  }
}
