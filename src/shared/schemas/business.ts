import { z } from 'zod';

export const SetupBusinessSchema = z.object({
  name: z.string().trim().min(1),
  businessType: z.enum(['RETAIL', 'SERVICE', 'F&B', 'OTHER']),
  address: z.string().optional(),
  phone: z.string().optional(),
  fiscalYearStart: z.number().int().min(1).max(12).default(1),
  ownerUsername: z.string().trim().min(1).default('owner')
});
