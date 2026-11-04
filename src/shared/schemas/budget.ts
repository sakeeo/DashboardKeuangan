import { z } from 'zod';

export const SetBudgetSchema = z.object({
  accountId: z.string(),
  periodKey: z.string().regex(/^\d{4}(-\d{2})?$/),
  amount: z.number().int().nonnegative()
});
