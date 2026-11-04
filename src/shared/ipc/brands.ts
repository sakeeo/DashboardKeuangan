import { z } from 'zod';
import { out } from './define';

export const DEFAULT_BRAND_NAME = 'Usaha Saya';
export interface BrandView { id: string; name: string; active: boolean; missing: boolean }

const brandName = z.string().trim().min(1).max(80);

export const brandsApi = {
  'brands:list': out<BrandView[]>()(z.undefined()),
  'brands:switch': out<null>()(z.object({ id: z.string() })),
  'brands:create': out<{ id: string }>()(z.object({ name: brandName })),
  'brands:rename': out<null>()(z.object({ id: z.string(), name: brandName })),
  'brands:delete': out<null>()(z.object({ id: z.string(), confirmName: z.string() }))
};
