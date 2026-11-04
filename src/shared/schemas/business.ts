import { z } from 'zod';

export const SetupBusinessSchema = z.object({
  name: z.string().trim().min(1),
  businessType: z.enum(['RETAIL', 'SERVICE', 'F&B', 'OTHER']),
  address: z.string().optional(),
  phone: z.string().optional(),
  fiscalYearStart: z.number().int().min(1).max(12).default(1),
  ownerUsername: z.string().trim().min(1).default('owner')
});

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Isi nama usaha').max(80),
  businessType: z.enum(['RETAIL', 'SERVICE', 'F&B', 'OTHER']),
  address: z.string().trim().max(200).nullable(),
  phone: z.string().trim().max(30).regex(/^[0-9+()\-\s]*$/, 'Nomor telepon tidak valid').nullable(),
  email: z.union([z.literal(''), z.string().trim().email().max(100)]).nullable()
}).partial();

export const MAX_LOGO_BYTES = 300 * 1024;
