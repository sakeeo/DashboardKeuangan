import { describe, expect, it } from 'vitest';
import { BusinessService } from '@main/services/business.service';
import { createTestDb } from '../helpers/db';

describe('BusinessService.setup', () => {
  it('menanam 30 akun, kategori terpetakan, dan satu user pemilik', () => {
    const db = createTestDb();
    const ctx = new BusinessService(db).setup({ name: 'Toko Berkah', businessType: 'RETAIL' });
    expect(db.prepare('SELECT COUNT(*) FROM accounts WHERE business_id=?').pluck().get(ctx.businessId)).toBe(30);
    expect(db.prepare('SELECT COUNT(*) FROM categories WHERE business_id=?').pluck().get(ctx.businessId)).toBe(11);
    expect(db.prepare("SELECT COUNT(*) FROM accounts WHERE is_system=1 AND code IN ('1301','2101','3101','3201','3301')").pluck().get()).toBe(5);
    expect(db.prepare('SELECT COUNT(*) FROM users WHERE business_id=?').pluck().get(ctx.businessId)).toBe(1);
    expect(ctx.userId).not.toBeNull();
  });
  it('menolak setup kedua dengan BUSINESS_EXISTS', () => {
    const db = createTestDb(); const svc = new BusinessService(db);
    svc.setup({ name: 'A', businessType: 'RETAIL' });
    expect(() => svc.setup({ name: 'B', businessType: 'RETAIL' })).toThrow(/BUSINESS_EXISTS|sudah/);
  });
  it('getProfile mengembalikan null sebelum setup', () => {
    expect(new BusinessService(createTestDb()).getProfile()).toBeNull();
  });
});
