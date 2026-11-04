import { z } from 'zod';
import { IsoDateSchema, RupiahPositiveSchema } from './common';

export const PaySchema = z.object({
  documentType: z.enum(['INVOICE', 'BILL']),
  documentId: z.string(),
  date: IsoDateSchema,
  financialAccountId: z.string(),
  amount: RupiahPositiveSchema,
  referenceNumber: z.string().max(60).optional()
});
