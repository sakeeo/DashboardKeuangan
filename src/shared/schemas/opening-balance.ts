import { z } from 'zod';
import { IsoDateSchema, RupiahPositiveSchema } from './common';

const Entry = z.object({ accountId: z.string(), amount: RupiahPositiveSchema });

export const OpeningBalanceSchema = z.object({
  date: IsoDateSchema,
  assets: z.array(Entry).min(1),
  liabilities: z.array(Entry).default([]),
  equity: z.array(Entry).min(1)
});
