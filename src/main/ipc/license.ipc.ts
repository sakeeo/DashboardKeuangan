import type { LicenseManager } from '../services/license/license-manager';
import type { Register } from './router';

export function registerLicense(register: Register, license: LicenseManager): void {
  register('license:status', () => license.status());
  register('license:activate', ({ key, brandId }) => license.activate(key, brandId));
}
