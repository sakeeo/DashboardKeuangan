import { z } from 'zod';

export const CreatePartySchema = z.object({
  name: z.string().trim().min(1),
  partyType: z.enum(['CUSTOMER', 'VENDOR', 'BOTH']),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string().optional()
});
