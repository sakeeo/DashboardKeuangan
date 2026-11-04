import { z } from 'zod';
import type { AssetRow } from '../../main/services/asset.service';
import type { BudgetRow } from '../../main/services/budget.service';
import type { SourceTransactionResult } from '../../main/services/transaction.service';
import { DisposeAssetSchema, RegisterAssetSchema } from '../schemas/asset';
import { SetBudgetSchema } from '../schemas/budget';
import { EquityEntrySchema } from '../schemas/equity';
import { out } from './define';

const periodKey = z.string().regex(/^\d{4}(-\d{2})?$/);

export const equityAssetsApi = {
  'equity:injectCapital': out<SourceTransactionResult>()(EquityEntrySchema),
  'equity:withdrawDrawings': out<SourceTransactionResult>()(EquityEntrySchema),
  'asset:list': out<AssetRow[]>()(z.undefined()),
  'asset:suggestAccounts': out<{ depreciationAccountId: string | null; expenseAccountId: string | null }>()(z.object({ assetAccountId: z.string() })),
  'asset:register': out<AssetRow>()(RegisterAssetSchema),
  'asset:runDepreciation': out<{ posted: number; skippedLockedPeriods: string[] }>()(z.object({ periodKey: z.string().regex(/^\d{4}-\d{2}$/).optional() }).optional()),
  'asset:dispose': out<{ journalId: string; gainOrLoss: number }>()(DisposeAssetSchema),
  'budget:set': out<null>()(SetBudgetSchema),
  'budget:remove': out<null>()(z.object({ accountId: z.string(), periodKey })),
  'budget:vsActual': out<BudgetRow[]>()(z.object({ periodKey }))
};
