import { z } from 'zod';
import type { AccountRow } from '../../main/services/accounting/account.service';
import type { BusinessProfile } from '../../main/services/business.service';
import type { FinancialAccountRow } from '../../main/services/financial-account.service';
import type { CategoryRow, TransactionListRow } from '../../main/services/transaction.service';
import type { StatementRow } from '../../main/services/reconciliation.service';
import { SetupBusinessSchema, UpdateProfileSchema } from '../schemas/business';
import { IsoDateSchema } from '../schemas/common';
import { CreateFinancialAccountSchema } from '../schemas/financial-account';
import { OpeningBalanceSchema } from '../schemas/opening-balance';
import { CreateTransactionSchema } from '../schemas/transaction';
import { out } from './define';

const TransactionFilterSchema = z.object({
  from: IsoDateSchema.optional(), to: IsoDateSchema.optional(),
  type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER', 'CAPITAL', 'DRAWING', 'OPENING_BALANCE']).optional(),
  financialAccountId: z.string().optional(), status: z.enum(['POSTED', 'REVERSED']).optional(),
  q: z.string().optional(), limit: z.number().int().positive().max(500).optional(), offset: z.number().int().nonnegative().optional(),
  sort: z.object({ key: z.enum(['date', 'amount', 'description', 'number']), dir: z.enum(['asc', 'desc']) }).optional()
}).optional();

const lineIds = z.object({ financialAccountId: z.string(), lineIds: z.array(z.string()).min(1) });

export const cashApi = {
  'business:getProfile': out<BusinessProfile | null>()(z.undefined()),
  'business:setup': out<{ businessId: string }>()(SetupBusinessSchema),
  'business:completeSetup': out<null>()(z.undefined()),
  'business:loadSampleData': out<{ businessName: string; transactions: number }>()(z.undefined()),
  'business:updateProfile': out<BusinessProfile>()(UpdateProfileSchema),
  'business:setLogo': out<BusinessProfile>()(z.object({ dataUrl: z.string().nullable() })),
  'coa:getAccounts': out<AccountRow[]>()(z.undefined()),
  'category:list': out<CategoryRow[]>()(z.object({ type: z.enum(['INCOME', 'EXPENSE']).optional() }).optional()),
  'financialAccount:list': out<FinancialAccountRow[]>()(z.object({ includeInactive: z.boolean().optional() }).optional()),
  'financialAccount:create': out<FinancialAccountRow>()(CreateFinancialAccountSchema),
  'financialAccount:deactivate': out<null>()(z.object({ id: z.string() })),
  'openingBalance:post': out<{ transactionId: string; journalId: string }>()(OpeningBalanceSchema),
  'transaction:create': out<{ transactionId: string; journalId: string; transactionNumber: string; deduplicated: boolean }>()(CreateTransactionSchema),
  'transaction:reverse': out<{ reversalJournalId: string }>()(z.object({ id: z.string(), reason: z.string().trim().min(1) })),
  'transaction:list': out<{ rows: TransactionListRow[]; total: number }>()(TransactionFilterSchema),
  'reconciliation:statement': out<StatementRow[]>()(z.object({ financialAccountId: z.string(), from: IsoDateSchema, to: IsoDateSchema })),
  'reconciliation:mark': out<null>()(lineIds),
  'reconciliation:unmark': out<null>()(lineIds),
  'reconciliation:summary': out<{ bookBalance: number; clearedBalance: number; difference: number }>()(
    z.object({ financialAccountId: z.string(), statementBalance: z.number().int(), asOf: IsoDateSchema }))
};
