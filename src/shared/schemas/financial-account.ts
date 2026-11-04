import { z } from 'zod';

export const CreateFinancialAccountSchema = z.object({
  name: z.string().trim().min(1),
  kind: z.enum(['CASH', 'BANK', 'EWALLET']),
  accountNumber: z.string().optional(),
  bankName: z.string().optional(),
  existingAccountCode: z.string().regex(/^\d{4}$/).optional()
});
export type AccountKind = 'CASH' | 'BANK' | 'EWALLET';
