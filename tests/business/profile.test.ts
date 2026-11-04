import { describe, expect, it } from 'vitest';
import { BusinessService } from '@main/services/business.service';
import { createTestDb } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
function setup() { const db = createTestDb(); const svc = new BusinessService(db); const ctx = svc.setup({ name: 'Toko Berkah', businessType: 'RETAIL' }); return { db, svc, ctx }; }

describe('profil usaha', () => {
  it('updateProfile menyimpan alamat, telepon, email; string kosong menjadi NULL', () => {
    const { svc, ctx } = setup();
    const p = svc.updateProfile(ctx, { name: 'Toko Berkah Jaya', address: 'Jl. Merdeka 1', phone: '0812-3456', email: 'toko@contoh.id' });
    expect(p).toMatchObject({ name: 'Toko Berkah Jaya', address: 'Jl. Merdeka 1', phone: '0812-3456', email: 'toko@contoh.id' });
    expect(svc.updateProfile(ctx, { email: '' }).email).toBeNull();
  });
  it('menolak nama kosong, telepon berhuruf, dan email salah', () => {
    const { svc, ctx } = setup();
    expect(() => svc.updateProfile(ctx, { name: '   ' })).toThrow();
    expect(() => svc.updateProfile(ctx, { phone: 'abc' })).toThrow();
    expect(() => svc.updateProfile(ctx, { email: 'bukan-email' })).toThrow();
  });
  it('setLogo menerima PNG valid, getHeader memuatnya, null menghapus', () => {
    const { svc, ctx } = setup();
    expect(svc.setLogo(ctx, PNG_1PX).logoDataUrl).toBe(PNG_1PX);
    expect(svc.getHeader()).toMatchObject({ name: 'Toko Berkah', logoDataUrl: PNG_1PX });
    expect(svc.setLogo(ctx, null).logoDataUrl).toBeNull();
  });
  it('setLogo menolak SVG, tipe palsu, data bukan gambar, dan ukuran > 300 KB', () => {
    const { svc, ctx } = setup();
    expectCode(() => svc.setLogo(ctx, 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), 'VALIDATION_ERROR');
    expectCode(() => svc.setLogo(ctx, 'data:image/png;base64,' + Buffer.from('bukan png').toString('base64')), 'VALIDATION_ERROR');
    expectCode(() => svc.setLogo(ctx, 'https://contoh.id/logo.png'), 'VALIDATION_ERROR');
    const big = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(301 * 1024)]).toString('base64');
    expectCode(() => svc.setLogo(ctx, `data:image/png;base64,${big}`), 'VALIDATION_ERROR');
  });
  it('getProfile membaca kolom baru dan getHeader null sebelum setup', () => {
    const db = createTestDb(); expect(new BusinessService(db).getHeader()).toBeNull();
    const { svc } = setup(); expect(svc.getProfile()).toMatchObject({ email: null, logoDataUrl: null });
  });
});
