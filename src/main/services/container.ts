import type Database from 'better-sqlite3';
import { AccountService } from './accounting/account.service';
import { AccountingEngine } from './accounting/engine.service';
import { LedgerService } from './accounting/ledger.service';
import { PeriodService } from './accounting/period.service';
import { ReversalService } from './accounting/reversal.service';
import { FiscalClosingService } from './accounting/fiscal-closing.service';
import { AgingService } from './billing/aging.service';
import { BalanceSheetService } from './reporting/balance-sheet.service';
import { CashFlowService } from './reporting/cash-flow.service';
import { JournalQueryService } from './reporting/journal-query.service';
import { ProfitLossService } from './reporting/profit-loss.service';
import { AssetService } from './asset.service';
import { BudgetService } from './budget.service';
import { EquityService } from './equity.service';
import { BillService } from './bill.service';
import { DashboardService } from './dashboard.service';
import { BusinessService } from './business.service';
import { FinancialAccountService } from './financial-account.service';
import { InvoiceService } from './invoice.service';
import { OpeningBalanceService } from './opening-balance.service';
import { PartyService } from './party.service';
import { ReconciliationService } from './reconciliation.service';
import { SettlementService } from './settlement.service';
import { TransactionService } from './transaction.service';

export function createServices(db: Database.Database) {
  const periods = new PeriodService(db);
  const engine = new AccountingEngine(db, periods);
  const reversal = new ReversalService(db, engine);
  const accounts = new AccountService(db);
  const financial = new FinancialAccountService(db, accounts);
  const transactions = new TransactionService(db, engine, reversal);
  const aging = new AgingService(db);
  const budget = new BudgetService(db);
  return {
    periods, engine, reversal, accounts,
    ledger: new LedgerService(db),
    business: new BusinessService(db),
    financial,
    opening: new OpeningBalanceService(db, engine),
    transactions,
    reconciliation: new ReconciliationService(db),
    parties: new PartyService(db),
    invoices: new InvoiceService(db, engine, reversal),
    bills: new BillService(db, engine, reversal),
    settlements: new SettlementService(db, engine, reversal),
    aging,
    equity: new EquityService(db, engine),
    assets: new AssetService(db, engine),
    budget,
    profitLoss: new ProfitLossService(db),
    balanceSheet: new BalanceSheetService(db),
    cashFlow: new CashFlowService(db),
    fiscal: new FiscalClosingService(db, engine, periods),
    journalQuery: new JournalQueryService(db),
    dashboard: new DashboardService(db, { financial, aging, transactions, budget })
  };
}
export type Services = ReturnType<typeof createServices>;
