import { z } from 'zod';
import type { AccountRow } from '../../main/services/accounting/account.service';
import type { FiscalClosingRow } from '../../main/services/accounting/fiscal-closing.service';
import type { LedgerResult, TrialBalance } from '../../main/services/accounting/ledger.service';
import type { PeriodRow } from '../../main/services/accounting/period.service';
import type { BalanceSheet } from '../../main/services/reporting/balance-sheet.service';
import type { CashFlow } from '../../main/services/reporting/cash-flow.service';
import type { JournalListRow } from '../../main/services/reporting/journal-query.service';
import type { ProfitLoss } from '../../main/services/reporting/profit-loss.service';
import { IsoDateSchema } from '../schemas/common';
import { out } from './define';

const range = z.object({ from: IsoDateSchema, to: IsoDateSchema });
const asOf = z.object({ asOf: IsoDateSchema });
const periodKey = z.object({ periodKey: z.string().regex(/^\d{4}-\d{2}$/) });
const manualLine = z.object({ accountId: z.string(), debit: z.number().int().nonnegative(), credit: z.number().int().nonnegative(), description: z.string().optional() });

export const ExportReportSchema = z.object({
  report: z.enum(['profitLoss', 'balanceSheet', 'cashFlow', 'aging', 'budget', 'trialBalance', 'ledger']),
  format: z.enum(['xlsx', 'pdf']),
  from: IsoDateSchema.optional(), to: IsoDateSchema.optional(), asOf: IsoDateSchema.optional(),
  type: z.enum(['INVOICE', 'BILL']).optional(), periodKey: z.string().regex(/^\d{4}(-\d{2})?$/).optional(), accountId: z.string().optional()
});

export const reportsApi = {
  'report:profitLoss': out<ProfitLoss>()(range),
  'report:balanceSheet': out<BalanceSheet>()(asOf),
  'report:cashFlow': out<CashFlow>()(range),
  'report:trialBalance': out<TrialBalance>()(asOf),
  'ledger:get': out<LedgerResult>()(z.object({ accountId: z.string(), from: IsoDateSchema, to: IsoDateSchema })),
  'coa:createAccount': out<AccountRow>()(z.object({
    code: z.string(), name: z.string().trim().min(1), type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE']),
    normal: z.enum(['DEBIT', 'CREDIT']).optional(), cashFlowActivity: z.enum(['OPERATING', 'INVESTING', 'FINANCING', 'NONE']).optional() })),
  'coa:rename': out<AccountRow>()(z.object({ id: z.string(), name: z.string().trim().min(1) })),
  'coa:setActive': out<AccountRow>()(z.object({ id: z.string(), active: z.boolean() })),
  'journal:list': out<{ rows: JournalListRow[]; total: number }>()(z.object({
    from: IsoDateSchema.optional(), to: IsoDateSchema.optional(), q: z.string().optional(),
    limit: z.number().int().positive().max(500).optional(), offset: z.number().int().nonnegative().optional(),
    sort: z.object({ key: z.enum(['date', 'number', 'total', 'description']), dir: z.enum(['asc', 'desc']) }).optional() }).optional()),
  'journal:getLines': out<{ code: string; name: string; debit: number; credit: number }[]>()(z.object({ journalId: z.string() })),
  'journal:postManual': out<{ id: string; journalNumber: string }>()(z.object({ date: IsoDateSchema, description: z.string().trim().min(1), lines: z.array(manualLine).min(2) })),
  'journal:reverse': out<{ originalId: string; reversalId: string; journalNumber: string }>()(z.object({ journalId: z.string(), reason: z.string().trim().min(1) })),
  'period:list': out<PeriodRow[]>()(z.object({ year: z.number().int() })),
  'period:lock': out<PeriodRow>()(periodKey),
  'period:unlock': out<PeriodRow>()(periodKey),
  'fiscal:close': out<{ closingJournalId: string; retainedEarningsAmount: number }>()(z.object({ year: z.number().int() })),
  'fiscal:list': out<FiscalClosingRow[]>()(z.undefined()),
  'export:report': out<{ filePath?: string; canceled?: boolean }>()(ExportReportSchema)
};
