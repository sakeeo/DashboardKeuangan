import { z } from 'zod';
import { IsoDateSchema, RupiahPositiveSchema } from './common';

const common = {
  date: IsoDateSchema,
  amount: RupiahPositiveSchema,
  description: z.string().max(200).optional(),
  referenceNumber: z.string().max(60).optional(),
  idempotencyKey: z.string().min(8)
};

export const CreateTransactionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('INCOME'), ...common, categoryId: z.string(), financialAccountId: z.string() }),
  z.object({ type: z.literal('EXPENSE'), ...common, categoryId: z.string(), financialAccountId: z.string() }),
  z.object({ type: z.literal('TRANSFER'), ...common, fromFinancialAccountId: z.string(), toFinancialAccountId: z.string() })
]);
export type CreateTransactionInput = z.input<typeof CreateTransactionSchema>;
