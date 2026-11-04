import { z } from 'zod';
import { IsoDateSchema, RupiahPositiveSchema } from './common';

export const RegisterAssetSchema = z.object({
  name: z.string().trim().min(1),
  assetAccountId: z.string(),
  depreciationAccountId: z.string(),
  expenseAccountId: z.string(),
  acquisitionDate: IsoDateSchema,
  cost: RupiahPositiveSchema,
  residual: z.number().int().nonnegative().default(0),
  usefulLifeMonths: z.number().int().positive()
});

export const DisposeAssetSchema = z.object({
  assetId: z.string(),
  date: IsoDateSchema,
  proceeds: z.number().int().nonnegative(),
  financialAccountId: z.string().optional()
});
