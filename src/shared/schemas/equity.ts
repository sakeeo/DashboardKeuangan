import { z } from 'zod';
import { IsoDateSchema, RupiahPositiveSchema } from './common';

export const EquityEntrySchema = z.object({
  date: IsoDateSchema,
  amount: RupiahPositiveSchema,
  financialAccountId: z.string(),
  description: z.string().max(200).optional(),
  idempotencyKey: z.string().min(8)
});
