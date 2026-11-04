import type Database from 'better-sqlite3';
import { AccountService } from './accounting/account.service';
import { AccountingEngine } from './accounting/engine.service';
import { LedgerService } from './accounting/ledger.service';
import { PeriodService } from './accounting/period.service';
import { ReversalService } from './accounting/reversal.service';
import { BusinessService } from './business.service';
import { FinancialAccountService } from './financial-account.service';
import { OpeningBalanceService } from './opening-balance.service';
import { ReconciliationService } from './reconciliation.service';
import { TransactionService } from './transaction.service';

export function createServices(db: Database.Database) {
  const periods = new PeriodService(db);
  const engine = new AccountingEngine(db, periods);
  const reversal = new ReversalService(db, engine);
  const accounts = new AccountService(db);
  return {
    periods, engine, reversal, accounts,
    ledger: new LedgerService(db),
    business: new BusinessService(db),
    financial: new FinancialAccountService(db, accounts),
    opening: new OpeningBalanceService(db, engine),
    transactions: new TransactionService(db, engine, reversal),
    reconciliation: new ReconciliationService(db)
  };
}
export type Services = ReturnType<typeof createServices>;
