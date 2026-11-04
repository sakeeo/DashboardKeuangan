import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { LicenseManager } from '@main/services/license/license-manager';
import { LicenseStore } from '@main/services/license/license-store';
import { payload, testKeys } from '../helpers/license';

const k = testKeys();
let file: string; let clock: Date;
const manager = (over: Partial<{ activeBrandId: string; brandIds: string[] }> = {}) => new LicenseManager({
  store: new LicenseStore(file), publicKey: k.publicB64, activeBrandId: over.activeBrandId ?? 'a',
  brandIds: () => over.brandIds ?? ['a'], now: () => clock
});
beforeEach(() => { file = join(mkdtempSync(join(tmpdir(), 'lic-')), 'license.json'); clock = new Date(2026, 10, 1, 10); });

describe('LicenseManager', () => {
  it('trial habis saat aplikasi terbuka langsung berlaku', () => {
    const m = manager();
    expect(m.check('transaction:create', {})).toBeNull();
    clock = new Date(2026, 10, 15, 10);
    expect(m.check('transaction:create', {})?.code).toBe('READ_ONLY');
  });
  it('status() menyimpan lastSeen sehingga jam mundur tertangkap setelah mulai ulang', () => {
    manager(); clock = new Date(2026, 10, 20, 10);
    manager().status();
    clock = new Date(2026, 10, 2, 10);
    expect(manager().view()).toMatchObject({ readOnly: true, trialDaysLeft: 0 });
  });
  it('aktivasi Advance dan bertahan setelah mulai ulang', () => {
    manager().activate(k.sign(payload('advance')));
    expect(manager().view()).toMatchObject({ plan: 'advance', readOnly: false, issuedTo: 'Toko Uji' });
  });
  it('kunci salah ditolak dan status tidak berubah', () => {
    const m = manager();
    expect(() => m.activate('rusak')).toThrowError(expect.objectContaining({ code: 'LICENSE_INVALID' }));
    expect(m.view().plan).toBe('trial');
  });
  it('Basic di atas Advance ditolak', () => {
    const m = manager(); m.activate(k.sign(payload('advance')));
    expect(() => m.activate(k.sign(payload('basic')))).toThrowError(expect.objectContaining({ code: 'LICENSE_DOWNGRADE' }));
    expect(m.view().plan).toBe('advance');
  });
  it('Basic dengan 1 usaha memakai usaha itu', () => {
    expect(manager().activate(k.sign(payload('basic')))).toMatchObject({ plan: 'basic', readOnly: false });
  });
  it('Basic dengan banyak usaha wajib brandId yang terdaftar', () => {
    const m = manager({ brandIds: ['a', 'b'] });
    expect(() => m.activate(k.sign(payload('basic')))).toThrowError(expect.objectContaining({ code: 'LICENSE_BRAND_REQUIRED' }));
    expect(() => m.activate(k.sign(payload('basic')), 'zzz')).toThrowError(expect.objectContaining({ code: 'LICENSE_BRAND_REQUIRED' }));
    expect(m.activate(k.sign(payload('basic')), 'b')).toMatchObject({ plan: 'basic', readOnly: true, readOnlyReason: 'inactive_brand' });
  });
  it('usaha aktif Basic tidak bisa dipindah dengan aktivasi ulang', () => {
    const m = manager({ brandIds: ['a', 'b'] });
    m.activate(k.sign(payload('basic')), 'a');
    expect(m.activate(k.sign(payload('basic')), 'b')).toMatchObject({ readOnly: false });
  });
  it('usaha aktif Basic yang sudah tidak terdaftar boleh dipilih ulang', () => {
    manager({ brandIds: ['a', 'b'] }).activate(k.sign(payload('basic')), 'b');
    expect(manager({ brandIds: ['a'] }).activate(k.sign(payload('basic')), 'a')).toMatchObject({ readOnly: false });
  });
  it('upgrade Basic ke Advance membuka semua usaha', () => {
    const m = manager({ brandIds: ['a', 'b'] });
    m.activate(k.sign(payload('basic')), 'b');
    expect(m.activate(k.sign(payload('advance')))).toMatchObject({ plan: 'advance', readOnly: false });
  });
  it('berkas rusak: hanya baca, tidak memulai trial, pulih lewat kunci', () => {
    writeFileSync(file, '{rusak');
    const m = manager();
    expect(m.view()).toMatchObject({ readOnly: true, readOnlyReason: 'corrupt' });
    expect(m.activate(k.sign(payload('advance')))).toMatchObject({ plan: 'advance', readOnly: false });
  });
  it('kunci tersimpan yang tidak valid diperlakukan sebagai rusak', () => {
    new LicenseStore(file).save({ trialStartedAt: clock.toISOString(), lastSeen: clock.toISOString(), key: testKeys().sign(payload('advance')), basicBrandId: null });
    expect(manager().view()).toMatchObject({ plan: 'trial', readOnly: true, readOnlyReason: 'corrupt' });
  });
});
