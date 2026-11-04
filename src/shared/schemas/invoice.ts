import { z } from 'zod';
import { IsoDateSchema } from './common';

export const CreateInvoiceSchema = z.object({
  partyId: z.string(),
  date: IsoDateSchema,
  dueDate: IsoDateSchema,
  lines: z.array(z.object({
    revenueAccountId: z.string(),
    itemName: z.string().trim().min(1),
    quantity: z.number().int().positive(),
    unitPrice: z.number().int().nonnegative()
  })).min(1),
  notes: z.string().max(300).optional()
});
