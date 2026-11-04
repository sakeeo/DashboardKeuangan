import { z } from 'zod';
import type { LicenseView } from '../license';
import { out } from './define';

export const licenseApi = {
  'license:status': out<LicenseView>()(z.undefined()),
  'license:activate': out<LicenseView>()(z.object({ key: z.string().trim().min(1).max(2000), brandId: z.string().optional() }))
};
