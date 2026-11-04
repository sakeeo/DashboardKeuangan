import { describe, expect, it } from 'vitest';
import { checkChannel, resolveEntitlement, type LicenseState } from '@main/services/license/entitlement';
import type { LicensePayload } from '@main/services/license/license-key';
import type { LicenseView } from '@shared/license';

const day = (d: number) => new Date(2026, 10, d, 15, 0, 0);
const state = (over: Partial<LicenseState> = {}): LicenseState => ({ trialStartedAt: day(1).toISOString(), lastSeen: day(1).toISOString(), key: null, basicBrandId: null, ...over });
const paid = (plan: 'basic' | 'advance'): LicensePayload => ({ plan, issuedTo: 'Toko', issuedAt: '2026-11-01', id: 'x' });
const resolve = (s: LicenseState | null, now: Date, p: LicensePayload | null = null) => resolveEntitlement({ state: s, payload: p, activeBrandId: 'a' }, now);

describe('resolveEntitlement', () => {
  it('hari ke-1: 14 hari tersisa', () => {
    expect(resolve(state(), day(1))).toMatchObject({ plan: 'trial', readOnly: false, trialDaysLeft: 14 });
  });
  it('hari ke-14: masih bisa menulis, 1 hari tersisa', () => {
    expect(resolve(state(), day(14))).toMatchObject({ readOnly: false, trialDaysLeft: 1 });
  });
  it('hari ke-15: hanya baca', () => {
    expect(resolve(state(), day(15))).toMatchObject({ plan: 'trial', readOnly: true, readOnlyReason: 'trial_expired', trialDaysLeft: 0 });
  });
  it('jam mundur tidak memperpanjang trial', () => {
    expect(resolve(state({ lastSeen: day(20).toISOString() }), day(2))).toMatchObject({ readOnly: true, trialDaysLeft: 0 });
  });
  it('status rusak: hanya baca', () => {
    expect(resolve(null, day(1))).toMatchObject({ plan: 'trial', readOnly: true, readOnlyReason: 'corrupt', trialDaysLeft: 0 });
  });
  it('Advance tidak terpengaruh masa trial', () => {
    expect(resolve(state(), day(30), paid('advance'))).toEqual({ plan: 'advance', readOnly: false, readOnlyReason: null, trialDaysLeft: null, issuedTo: 'Toko' });
  });
  it('Basic: usaha aktif bisa menulis, usaha lain hanya baca', () => {
    expect(resolve(state({ basicBrandId: 'a' }), day(30), paid('basic'))).toMatchObject({ plan: 'basic', readOnly: false });
    expect(resolve(state({ basicBrandId: 'b' }), day(30), paid('basic'))).toMatchObject({ plan: 'basic', readOnly: true, readOnlyReason: 'inactive_brand' });
  });
});

const view = (plan: LicenseView['plan'], readOnly = false): LicenseView => ({ plan, readOnly, readOnlyReason: readOnly ? 'trial_expired' : null, trialDaysLeft: null, issuedTo: null });

describe('checkChannel', () => {
  it('Basic ditolak dari channel Advance', () => {
    expect(checkChannel('journal:postManual', undefined, view('basic'))?.code).toBe('PLAN_REQUIRED');
    expect(checkChannel('ledger:get', undefined, view('basic'))?.code).toBe('PLAN_REQUIRED');
  });
  it('Basic boleh tutup buku dan penyusutan', () => {
    expect(checkChannel('fiscal:close', undefined, view('basic'))).toBeNull();
    expect(checkChannel('asset:runDepreciation', undefined, view('basic'))).toBeNull();
  });
  it('trial dan Advance boleh channel Advance', () => {
    expect(checkChannel('journal:postManual', undefined, view('trial'))).toBeNull();
    expect(checkChannel('journal:postManual', undefined, view('advance'))).toBeNull();
  });
  it('hanya baca: tulis ditolak, baca dan cadangan boleh', () => {
    const v = view('trial', true);
    expect(checkChannel('transaction:create', undefined, v)?.code).toBe('READ_ONLY');
    expect(checkChannel('data:reset', undefined, v)?.code).toBe('READ_ONLY');
    expect(checkChannel('report:trialBalance', undefined, v)).toBeNull();
    expect(checkChannel('backup:restore', undefined, v)).toBeNull();
  });
  it('export:report memeriksa jenis laporan', () => {
    for (const report of ['trialBalance', 'ledger']) expect(checkChannel('export:report', { report }, view('basic'))?.code).toBe('PLAN_REQUIRED');
    for (const report of ['profitLoss', 'budget', 'aging']) expect(checkChannel('export:report', { report }, view('basic'))).toBeNull();
    expect(checkChannel('export:report', { report: 'ledger' }, view('trial', true))).toBeNull();
  });
  it('payload bukan objek tidak melempar galat', () => {
    expect(checkChannel('export:report', undefined, view('basic'))).toBeNull();
    expect(checkChannel('export:report', 'aneh', view('basic'))).toBeNull();
  });
});
