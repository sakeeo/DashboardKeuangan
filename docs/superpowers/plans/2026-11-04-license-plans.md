# Paket Free, Basic, Advance: Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menegakkan paket Free 14 hari, Basic, dan Advance secara offline dengan kunci lisensi Ed25519, sesuai `docs/superpowers/specs/2026-11-04-license-plans-design.md`.

**Architecture:** Peta `Record<ApiChannel, ChannelRule>` dan fungsi murni `resolveEntitlement` menentukan hak akses. `LicenseManager` memegang status dari `userData/license.json`. `createRouter` memeriksa hak akses di satu titik setelah pemeriksaan kunci aplikasi. Renderer hanya memberi tampilan dan menangani galat secara terpusat.

**Tech Stack:** Electron, TypeScript, `node:crypto` (Ed25519), Zod, React, Zustand, Vitest, Playwright.

## Global Constraints

- Offline penuh: tanpa login, tanpa server, tanpa telemetri, tanpa dependensi baru.
- Trial 14 hari. Hari ke-1 adalah tanggal `trialStartedAt`.
- Kunci privat tidak pernah masuk repositori atau installer.
- Tidak ada data yang dihapus karena status lisensi.
- Router adalah penegak utama. Tampilan renderer hanya bantuan.
- Teks antarmuka berbahasa Indonesia.

## Sebelum mulai

Working tree `feat/multi-brand` sedang berisi perubahan lain yang belum di-commit, termasuk `AssetsPage.tsx`, `ReportsPage.tsx`, `SettingsPage.tsx`, `LockScreen.tsx`, dan `BrandManager.tsx`. Multi usaha sudah ada di kode dan masih dikerjakan.

- Jangan memakai `git add -A` atau `git add .`. Hanya tambahkan berkas yang disebut di setiap task.
- Sebelum Task 8, pastikan perubahan pada `AssetsPage.tsx` sudah di-commit oleh pemiliknya. Bila belum, tanyakan pengguna, karena `git add` berkas itu ikut membawa perubahan orang lain.
- `billing:print` belum ada. Saat fitur cetak masuk, tipe `Record` memaksa channel itu diklasifikasikan: `{ minPlan: 'basic', write: false }`.

## Peta berkas

| Berkas | Tanggung jawab |
|---|---|
| `src/shared/license.ts` | Tipe `Plan`, `PaidPlan`, `LicenseView` |
| `src/shared/ipc/license.ts` | Kontrak `license:status`, `license:activate` |
| `src/main/services/license/public-key.ts` | Konstanta kunci publik |
| `src/main/services/license/license-key.ts` | Verifikasi kunci |
| `src/main/services/license/channel-rules.ts` | Peta channel ke paket |
| `src/main/services/license/entitlement.ts` | `resolveEntitlement`, `checkChannel` |
| `src/main/services/license/license-store.ts` | Baca dan tulis `license.json` |
| `src/main/services/license/license-manager.ts` | Status berjalan dan aktivasi |
| `src/main/ipc/license.ipc.ts` | Handler IPC |
| `src/renderer/src/stores/license.ts` | Status lisensi di renderer |
| `src/renderer/src/components/license/*` | `UpgradeModal`, `LicenseBanner`, `LicenseCard` |
| `tests/helpers/license.ts` | Pasangan kunci uji dan pembuat kunci uji |

---

### Task 1: Kontrak bersama dan peta channel

**Files:**
- Create: `src/shared/license.ts`, `src/shared/ipc/license.ts`, `src/main/services/license/channel-rules.ts`
- Modify: `src/shared/errors.ts:7`, `src/shared/ipc/index.ts`
- Test: `tests/license/channel-rules.test.ts`

**Interfaces:**
- Produces: `Plan`, `PaidPlan`, `ReadOnlyReason`, `LicenseView`, `CHANNEL_RULES`, `ADVANCE_EXPORTS`, `ChannelRule`, kode galat baru.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/license/channel-rules.test.ts
import { describe, expect, it } from 'vitest';
import { ADVANCE_EXPORTS, CHANNEL_RULES } from '@main/services/license/channel-rules';
import { api } from '@shared/ipc';

const advance = (Object.keys(CHANNEL_RULES) as (keyof typeof CHANNEL_RULES)[]).filter((c) => CHANNEL_RULES[c].minPlan === 'advance').sort();

describe('CHANNEL_RULES', () => {
  it('mencakup semua channel api', () => {
    expect(Object.keys(CHANNEL_RULES).sort()).toEqual(Object.keys(api).sort());
  });
  it('daftar khusus Advance sama dengan spec', () => {
    expect(advance).toEqual([
      'asset:register', 'asset:suggestAccounts', 'brands:create', 'budget:remove', 'budget:set',
      'coa:createAccount', 'coa:rename', 'coa:setActive',
      'journal:getLines', 'journal:list', 'journal:postManual', 'journal:reverse',
      'ledger:get', 'period:lock', 'period:unlock',
      'reconciliation:mark', 'reconciliation:statement', 'reconciliation:summary', 'reconciliation:unmark',
      'report:trialBalance'
    ]);
  });
  it('tutup buku, daftar periode, dan aset lama tetap Basic', () => {
    for (const c of ['fiscal:close', 'period:list', 'asset:list', 'asset:runDepreciation', 'asset:dispose', 'budget:vsActual'] as const) {
      expect(CHANNEL_RULES[c].minPlan).toBe('basic');
    }
  });
  it('channel yang tetap boleh saat hanya baca', () => {
    for (const c of ['backup:create', 'backup:restore', 'backup:restoreLatest', 'backup:setSettings', 'export:report', 'brands:switch', 'license:activate', 'auth:setPin'] as const) {
      expect(CHANNEL_RULES[c].write).toBe(false);
    }
  });
  it('channel tulis yang disebut spec', () => {
    for (const c of ['data:reset', 'asset:runDepreciation', 'brands:create', 'brands:rename', 'brands:delete', 'business:setup'] as const) {
      expect(CHANNEL_RULES[c].write).toBe(true);
    }
  });
  it('jenis ekspor khusus Advance', () => {
    expect([...ADVANCE_EXPORTS].sort()).toEqual(['ledger', 'trialBalance']);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/license/channel-rules.test.ts`
Expected: FAIL, modul `channel-rules` tidak ditemukan.

- [ ] **Step 3: Tulis tipe dan kontrak**

```ts
// src/shared/license.ts
export type PaidPlan = 'basic' | 'advance';
export type Plan = 'trial' | PaidPlan;
export type ReadOnlyReason = 'trial_expired' | 'corrupt' | 'inactive_brand';

export interface LicenseView {
  plan: Plan;
  readOnly: boolean;
  readOnlyReason: ReadOnlyReason | null;
  /** Sisa hari trial; null bila sudah memakai kunci. */
  trialDaysLeft: number | null;
  issuedTo: string | null;
}
```

```ts
// src/shared/ipc/license.ts
import { z } from 'zod';
import type { LicenseView } from '../license';
import { out } from './define';

export const licenseApi = {
  'license:status': out<LicenseView>()(z.undefined()),
  'license:activate': out<LicenseView>()(z.object({ key: z.string().trim().min(1).max(2000), brandId: z.string().optional() }))
};
```

Di `src/shared/ipc/index.ts`, tambahkan `import { licenseApi } from './license';` dan `...licenseApi` di akhir objek `api`.

Di `src/shared/errors.ts`, ubah baris terakhir `ErrorCode` menjadi:

```ts
  | 'VALIDATION_ERROR' | 'NOT_FOUND' | 'BACKUP_INVALID' | 'AUTH_FAILED' | 'AUTH_LOCKED' | 'INTERNAL'
  | 'PLAN_REQUIRED' | 'READ_ONLY' | 'LICENSE_INVALID' | 'LICENSE_DOWNGRADE' | 'LICENSE_BRAND_REQUIRED';
```

- [ ] **Step 4: Tulis peta channel**

```ts
// src/main/services/license/channel-rules.ts
import type { ApiChannel } from '@shared/ipc';
import type { PaidPlan } from '@shared/license';

/** `write: true` berarti diblokir saat hanya baca. Cadangan, ekspor, dan PIN sengaja `false`. */
export interface ChannelRule { minPlan: PaidPlan; write: boolean }

const read: ChannelRule = { minPlan: 'basic', write: false };
const write: ChannelRule = { minPlan: 'basic', write: true };
const advRead: ChannelRule = { minPlan: 'advance', write: false };
const advWrite: ChannelRule = { minPlan: 'advance', write: true };

/** Tipe Record membuat channel baru gagal dikompilasi sampai diklasifikasikan. */
export const CHANNEL_RULES: Record<ApiChannel, ChannelRule> = {
  'system:getSchemaVersion': read,
  'license:status': read, 'license:activate': read,
  'auth:status': read, 'auth:verify': read, 'auth:lock': read, 'auth:setPin': read, 'auth:disable': read,
  'backup:create': read, 'backup:list': read, 'backup:getSettings': read, 'backup:setSettings': read,
  'backup:verify': read, 'backup:restore': read, 'backup:restoreLatest': read, 'data:reset': write,
  'brands:list': read, 'brands:switch': read, 'brands:create': advWrite, 'brands:rename': write, 'brands:delete': write,
  'dashboard:getSummary': read,
  'business:getProfile': read, 'business:setup': write, 'business:updateProfile': write, 'business:setLogo': write,
  'business:loadSampleData': write, 'business:completeSetup': write,
  'coa:getAccounts': read, 'category:list': read,
  'financialAccount:list': read, 'financialAccount:create': write, 'financialAccount:deactivate': write,
  'openingBalance:post': write,
  'transaction:create': write, 'transaction:reverse': write, 'transaction:list': read,
  'reconciliation:statement': advRead, 'reconciliation:summary': advRead, 'reconciliation:mark': advWrite, 'reconciliation:unmark': advWrite,
  'party:list': read, 'party:create': write, 'party:update': write, 'party:deactivate': write,
  'invoice:create': write, 'invoice:get': read, 'invoice:list': read, 'invoice:void': write,
  'bill:create': write, 'bill:get': read, 'bill:list': read, 'bill:void': write,
  'settlement:pay': write, 'settlement:list': read, 'settlement:reverse': write,
  'aging:get': read, 'attention:list': read,
  'equity:injectCapital': write, 'equity:withdrawDrawings': write,
  'asset:list': read, 'asset:suggestAccounts': advRead, 'asset:register': advWrite, 'asset:runDepreciation': write, 'asset:dispose': write,
  'budget:set': advWrite, 'budget:remove': advWrite, 'budget:vsActual': read,
  'report:profitLoss': read, 'report:balanceSheet': read, 'report:cashFlow': read, 'report:trialBalance': advRead,
  'ledger:get': advRead,
  'coa:createAccount': advWrite, 'coa:rename': advWrite, 'coa:setActive': advWrite,
  'journal:list': advRead, 'journal:getLines': advRead, 'journal:postManual': advWrite, 'journal:reverse': advWrite,
  'period:list': read, 'period:lock': advWrite, 'period:unlock': advWrite,
  'fiscal:close': write, 'fiscal:list': read,
  'export:report': read
};

/** Jenis `export:report` yang memerlukan Advance. Ekspor `budget` tetap terbuka di Basic. */
export const ADVANCE_EXPORTS: ReadonlySet<string> = new Set(['trialBalance', 'ledger']);
```

- [ ] **Step 5: Jalankan tes dan typecheck**

Run: `npx vitest run tests/license/channel-rules.test.ts`
Expected: PASS

Run: `npm run typecheck`
Expected: tidak ada galat di berkas Task 1. Bila ada channel `api` yang belum tercantum, tambahkan sesuai sifat baca atau tulisnya.

- [ ] **Step 6: Commit**

```bash
git add src/shared/license.ts src/shared/ipc/license.ts src/shared/ipc/index.ts src/shared/errors.ts src/main/services/license/channel-rules.ts tests/license/channel-rules.test.ts
git commit -m "feat(license): kontrak bersama dan peta channel ke paket"
```

---

### Task 2: Verifikasi kunci lisensi

**Files:**
- Create: `src/main/services/license/license-key.ts`, `src/main/services/license/public-key.ts`, `tests/helpers/license.ts`
- Test: `tests/license/license-key.test.ts`

**Interfaces:**
- Consumes: `PaidPlan`, `AppError`.
- Produces: `LicensePayload { plan: PaidPlan; issuedTo: string; issuedAt: string; id: string }`, `verifyLicenseKey(key: string, publicKeyB64: string): LicensePayload`, `LICENSE_PUBLIC_KEY`, `testKeys(): { publicB64: string; sign(p: object): string }`.

- [ ] **Step 1: Tulis helper dan tes yang gagal**

```ts
// tests/helpers/license.ts
import { generateKeyPairSync, sign } from 'node:crypto';

export function testKeys() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    publicB64: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
    sign(payload: object): string {
      const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
      return `${body}.${sign(null, Buffer.from(body), privateKey).toString('base64url')}`;
    }
  };
}

export const payload = (plan: 'basic' | 'advance', issuedTo = 'Toko Uji') => ({ plan, issuedTo, issuedAt: '2026-11-04', id: 'lic-1' });
```

```ts
// tests/license/license-key.test.ts
import { describe, expect, it } from 'vitest';
import { verifyLicenseKey } from '@main/services/license/license-key';
import { payload, testKeys } from '../helpers/license';

const k = testKeys();
const invalid = (fn: () => unknown) => expect(fn).toThrowError(expect.objectContaining({ code: 'LICENSE_INVALID' }));

describe('verifyLicenseKey', () => {
  it('menerima kunci valid dan mengabaikan spasi di tepi', () => {
    expect(verifyLicenseKey(`  ${k.sign(payload('advance'))}\n`, k.publicB64)).toEqual(payload('advance'));
  });
  it('menolak tanda tangan dari pasangan kunci lain', () => {
    invalid(() => verifyLicenseKey(testKeys().sign(payload('advance')), k.publicB64));
  });
  it('menolak payload yang diubah', () => {
    const [, sig] = k.sign(payload('basic')).split('.');
    const forged = Buffer.from(JSON.stringify(payload('advance'))).toString('base64url');
    invalid(() => verifyLicenseKey(`${forged}.${sig}`, k.publicB64));
  });
  it('menolak format rusak', () => {
    for (const bad of ['', 'abc', 'a.b.c', '!!!.???']) invalid(() => verifyLicenseKey(bad, k.publicB64));
  });
  it('menolak payload bertanda tangan valid dengan plan tak dikenal', () => {
    invalid(() => verifyLicenseKey(k.sign({ ...payload('basic'), plan: 'gold' }), k.publicB64));
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/license/license-key.test.ts`
Expected: FAIL, modul `license-key` tidak ditemukan.

- [ ] **Step 3: Tulis implementasi**

```ts
// src/main/services/license/license-key.ts
import { createPublicKey, verify } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '@shared/errors';

const schema = z.object({ plan: z.enum(['basic', 'advance']), issuedTo: z.string().min(1), issuedAt: z.string().min(1), id: z.string().min(1) });
export type LicensePayload = z.infer<typeof schema>;

/** Format `base64url(payload).base64url(signature)`. Tanda tangan mencakup teks segmen payload. */
export function verifyLicenseKey(key: string, publicKeyB64: string): LicensePayload {
  const fail = () => new AppError('LICENSE_INVALID', 'Kunci lisensi tidak valid');
  const parts = key.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) throw fail();
  const [body, sig] = parts as [string, string];
  const publicKey = createPublicKey({ key: Buffer.from(publicKeyB64, 'base64'), format: 'der', type: 'spki' });
  let ok = false;
  try { ok = verify(null, Buffer.from(body), publicKey, Buffer.from(sig, 'base64url')); } catch { throw fail(); }
  if (!ok) throw fail();
  try { return schema.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))); } catch { throw fail(); }
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/license/license-key.test.ts`
Expected: PASS

- [ ] **Step 5: Buat pasangan kunci produksi**

Bila berkas `~/.kerabat-finance/license-private.pem` sudah ada, jangan menimpanya. Lewati ke perintah cetak di bawah. Perintah ini menulis kunci privat di luar repositori dan hanya mencetak kunci publik:

```bash
mkdir -p ~/.kerabat-finance && node -e "const c=require('crypto'),f=require('fs'),p=require('os').homedir()+'/.kerabat-finance/license-private.pem';const {publicKey,privateKey}=c.generateKeyPairSync('ed25519');f.writeFileSync(p,privateKey.export({format:'pem',type:'pkcs8'}),{flag:'wx',mode:0o600});console.log(publicKey.export({format:'der',type:'spki'}).toString('base64'))"
```

Untuk mencetak kunci publik dari berkas yang sudah ada:

```bash
node -e "const c=require('crypto'),f=require('fs');console.log(c.createPublicKey(f.readFileSync(require('os').homedir()+'/.kerabat-finance/license-private.pem')).export({format:'der',type:'spki'}).toString('base64'))"
```

Beri tahu pengguna untuk mencadangkan berkas itu. Bila hilang, tidak ada kunci baru yang cocok dengan aplikasi terpasang. Bila bocor, siapa pun bisa membuat kunci.

- [ ] **Step 6: Simpan kunci publik**

Isi konstanta dengan keluaran perintah Step 5:

```ts
// src/main/services/license/public-key.ts
/** Kunci publik Ed25519 (SPKI DER, base64). Kunci privat pasangannya tidak ada di repositori. */
export const LICENSE_PUBLIC_KEY = '<keluaran perintah Step 5>';
```

- [ ] **Step 7: Commit**

```bash
git add src/main/services/license/license-key.ts src/main/services/license/public-key.ts tests/helpers/license.ts tests/license/license-key.test.ts
git commit -m "feat(license): verifikasi kunci Ed25519"
```

---

### Task 3: Hak akses murni

**Files:**
- Create: `src/main/services/license/entitlement.ts`
- Test: `tests/license/entitlement.test.ts`

**Interfaces:**
- Consumes: `CHANNEL_RULES`, `ADVANCE_EXPORTS`, `LicensePayload`, `LicenseView`.
- Produces: `LicenseState { trialStartedAt: string; lastSeen: string; key: string | null; basicBrandId: string | null }`, `TRIAL_DAYS`, `resolveEntitlement(input: { state: LicenseState | null; payload: LicensePayload | null; activeBrandId: string }, now: Date): LicenseView`, `checkChannel(channel: ApiChannel, payload: unknown, view: LicenseView): Denied | null`, `Denied { code: 'PLAN_REQUIRED' | 'READ_ONLY'; message: string }`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/license/entitlement.test.ts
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
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/license/entitlement.test.ts`
Expected: FAIL, modul `entitlement` tidak ditemukan.

- [ ] **Step 3: Tulis implementasi**

```ts
// src/main/services/license/entitlement.ts
import type { ApiChannel } from '@shared/ipc';
import type { LicenseView, ReadOnlyReason } from '@shared/license';
import { ADVANCE_EXPORTS, CHANNEL_RULES } from './channel-rules';
import type { LicensePayload } from './license-key';

export const TRIAL_DAYS = 14;

export interface LicenseState { trialStartedAt: string; lastSeen: string; key: string | null; basicBrandId: string | null }
export interface Denied { code: 'PLAN_REQUIRED' | 'READ_ONLY'; message: string }

const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;

export function resolveEntitlement(input: { state: LicenseState | null; payload: LicensePayload | null; activeBrandId: string }, now: Date): LicenseView {
  const { state, payload, activeBrandId } = input;
  if (!state) return { plan: 'trial', readOnly: true, readOnlyReason: 'corrupt', trialDaysLeft: 0, issuedTo: null };
  if (payload?.plan === 'advance') return { plan: 'advance', readOnly: false, readOnlyReason: null, trialDaysLeft: null, issuedTo: payload.issuedTo };
  if (payload?.plan === 'basic') {
    const readOnly = state.basicBrandId !== activeBrandId;
    return { plan: 'basic', readOnly, readOnlyReason: readOnly ? 'inactive_brand' : null, trialDaysLeft: null, issuedTo: payload.issuedTo };
  }
  const effective = new Date(Math.max(now.getTime(), new Date(state.lastSeen).getTime()));
  const elapsed = dayNumber(effective) - dayNumber(new Date(state.trialStartedAt));
  const left = Math.max(0, Math.min(TRIAL_DAYS, TRIAL_DAYS - elapsed));
  return { plan: 'trial', readOnly: left === 0, readOnlyReason: left === 0 ? 'trial_expired' : null, trialDaysLeft: left, issuedTo: null };
}

const READ_ONLY_MESSAGE: Record<ReadOnlyReason, string> = {
  trial_expired: 'Masa coba sudah berakhir. Data hanya bisa dibaca sampai kunci lisensi diaktifkan.',
  corrupt: 'Data lisensi rusak. Data hanya bisa dibaca sampai kunci lisensi dimasukkan.',
  inactive_brand: 'Paket Basic hanya bisa mengubah 1 usaha. Usaha ini hanya bisa dibaca.'
};

export function checkChannel(channel: ApiChannel, payload: unknown, view: LicenseView): Denied | null {
  const rule = CHANNEL_RULES[channel];
  const report = channel === 'export:report' && payload && typeof payload === 'object' ? (payload as { report?: unknown }).report : undefined;
  const needsAdvance = rule.minPlan === 'advance' || (typeof report === 'string' && ADVANCE_EXPORTS.has(report));
  if (needsAdvance && view.plan === 'basic') return { code: 'PLAN_REQUIRED', message: 'Fitur ini tersedia di paket Advance.' };
  if (rule.write && view.readOnly) return { code: 'READ_ONLY', message: READ_ONLY_MESSAGE[view.readOnlyReason ?? 'trial_expired'] };
  return null;
}
```

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/license/entitlement.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/main/services/license/entitlement.ts tests/license/entitlement.test.ts
git commit -m "feat(license): resolveEntitlement dan checkChannel"
```

---

### Task 4: Penyimpanan dan pengelola lisensi

**Files:**
- Create: `src/main/services/license/license-store.ts`, `src/main/services/license/license-manager.ts`
- Test: `tests/license/license-store.test.ts`, `tests/license/license-manager.test.ts`

**Interfaces:**
- Consumes: `LicenseState`, `resolveEntitlement`, `checkChannel`, `verifyLicenseKey`.
- Produces: `LicenseStore(file: string)` dengan `load(now: Date): LicenseState | null` dan `save(state: LicenseState): void`. `LicenseManager(deps: { store; publicKey: string; activeBrandId: string; brandIds(): string[]; now(): Date })` dengan `view(): LicenseView`, `status(): LicenseView`, `check(channel, payload): Denied | null`, `activate(key: string, brandId?: string): LicenseView`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// tests/license/license-store.test.ts
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { LicenseStore } from '@main/services/license/license-store';

let file: string;
const now = new Date(2026, 10, 4, 10);
beforeEach(() => { file = join(mkdtempSync(join(tmpdir(), 'lic-')), 'license.json'); });

describe('LicenseStore', () => {
  it('berkas tidak ada: memulai trial dan menulis berkas', () => {
    const s = new LicenseStore(file).load(now);
    expect(s).toEqual({ trialStartedAt: now.toISOString(), lastSeen: now.toISOString(), key: null, basicBrandId: null });
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(s);
  });
  it('berkas rusak: null dan tidak ditimpa', () => {
    for (const bad of ['{bukan json', '{"key":null}', '[]']) {
      writeFileSync(file, bad);
      expect(new LicenseStore(file).load(now)).toBeNull();
      expect(readFileSync(file, 'utf8')).toBe(bad);
    }
  });
  it('save lalu load menghasilkan nilai sama, tanpa berkas sementara tersisa', () => {
    const st = new LicenseStore(file);
    const state = { trialStartedAt: now.toISOString(), lastSeen: now.toISOString(), key: 'k', basicBrandId: 'a' };
    st.save(state);
    expect(st.load(now)).toEqual(state);
    expect(existsSync(`${file}.tmp`)).toBe(false);
  });
});
```

```ts
// tests/license/license-manager.test.ts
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
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/license/license-store.test.ts tests/license/license-manager.test.ts`
Expected: FAIL, modul tidak ditemukan.

- [ ] **Step 3: Tulis store**

```ts
// src/main/services/license/license-store.ts
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import type { LicenseState } from './entitlement';

const schema = z.object({ trialStartedAt: z.string().datetime(), lastSeen: z.string().datetime(), key: z.string().nullable(), basicBrandId: z.string().nullable() });

export class LicenseStore {
  constructor(private readonly file: string) {}

  /** Berkas tidak ada: trial baru dimulai. Berkas rusak: null dan berkas dibiarkan. */
  load(now: Date): LicenseState | null {
    if (!existsSync(this.file)) {
      const state: LicenseState = { trialStartedAt: now.toISOString(), lastSeen: now.toISOString(), key: null, basicBrandId: null };
      this.save(state);
      return state;
    }
    try { return schema.parse(JSON.parse(readFileSync(this.file, 'utf8'))); } catch { return null; }
  }

  /** Tulis lalu ganti nama agar mati listrik tidak meninggalkan berkas setengah jadi. */
  save(state: LicenseState): void {
    writeFileSync(`${this.file}.tmp`, JSON.stringify(state));
    renameSync(`${this.file}.tmp`, this.file);
  }
}
```

- [ ] **Step 4: Tulis manager**

```ts
// src/main/services/license/license-manager.ts
import { AppError } from '@shared/errors';
import type { ApiChannel } from '@shared/ipc';
import type { LicenseView } from '@shared/license';
import { checkChannel, resolveEntitlement, type Denied, type LicenseState } from './entitlement';
import { verifyLicenseKey, type LicensePayload } from './license-key';
import type { LicenseStore } from './license-store';

export interface LicenseManagerDeps {
  store: LicenseStore;
  publicKey: string;
  activeBrandId: string;
  brandIds(): string[];
  now(): Date;
}

export class LicenseManager {
  private state: LicenseState | null;
  private payload: LicensePayload | null = null;

  constructor(private readonly deps: LicenseManagerDeps) {
    this.state = deps.store.load(deps.now());
    if (this.state?.key) {
      try { this.payload = verifyLicenseKey(this.state.key, deps.publicKey); } catch { this.state = null; }
    }
    this.touch();
  }

  view(): LicenseView {
    return resolveEntitlement({ state: this.state, payload: this.payload, activeBrandId: this.deps.activeBrandId }, this.deps.now());
  }

  status(): LicenseView { this.touch(); return this.view(); }

  check(channel: ApiChannel, payload: unknown): Denied | null { return checkChannel(channel, payload, this.view()); }

  activate(key: string, brandId?: string): LicenseView {
    const next = verifyLicenseKey(key, this.deps.publicKey);
    if (next.plan === 'basic' && this.payload?.plan === 'advance') throw new AppError('LICENSE_DOWNGRADE', 'Kunci Advance sudah aktif. Kunci Basic tidak dipakai.');
    const nowIso = this.deps.now().toISOString();
    const base: LicenseState = this.state ?? { trialStartedAt: nowIso, lastSeen: nowIso, key: null, basicBrandId: null };
    const state: LicenseState = { ...base, key: key.trim(), basicBrandId: next.plan === 'basic' ? this.chooseBasicBrand(brandId) : null };
    this.deps.store.save(state);
    this.state = state; this.payload = next;
    return this.view();
  }

  private chooseBasicBrand(brandId?: string): string {
    const ids = this.deps.brandIds();
    const kept = this.state?.basicBrandId;
    if (kept && ids.includes(kept)) return kept;
    if (ids.length === 1) return ids[0]!;
    if (!brandId || !ids.includes(brandId)) throw new AppError('LICENSE_BRAND_REQUIRED', 'Pilih 1 usaha aktif untuk paket Basic.');
    return brandId;
  }

  private touch(): void {
    if (!this.state) return;
    const now = this.deps.now();
    if (now.getTime() <= new Date(this.state.lastSeen).getTime()) return;
    this.state = { ...this.state, lastSeen: now.toISOString() };
    try { this.deps.store.save(this.state); } catch { /* Gagal menulis tidak boleh menghentikan aplikasi. */ }
  }
}
```

Tes `usaha aktif Basic yang sudah tidak terdaftar` melewati `kept` yang tidak ada di `ids`, lalu `ids.length === 1` memilih `'a'`.

- [ ] **Step 5: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/license/license-store.test.ts tests/license/license-manager.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/main/services/license/license-store.ts src/main/services/license/license-manager.ts tests/license/license-store.test.ts tests/license/license-manager.test.ts
git commit -m "feat(license): penyimpanan dan pengelola lisensi"
```

---

### Task 5: Penegakan di router dan pemasangan IPC

**Files:**
- Create: `src/main/ipc/license.ipc.ts`
- Modify: `src/main/ipc/router.ts`, `src/main/index.ts`
- Test: `tests/ipc/router.test.ts`, `tests/license/license-ipc.test.ts`

**Interfaces:**
- Consumes: `LicenseManager`, `Denied`, `LICENSE_PUBLIC_KEY`.
- Produces: `RouterEntitlement { check(channel: ApiChannel, payload: unknown): Denied | null }`, argumen ketiga opsional `createRouter(registrar, guard?, entitlement?)`, `registerLicense(register, license)`.

- [ ] **Step 1: Tulis tes yang gagal**

Tambahkan ke akhir `describe` di `tests/ipc/router.test.ts`:

```ts
  it('entitlement menolak sebelum validasi input dan handler', async () => {
    const { registrar, invoke } = fakeRegistrar();
    let called = false;
    createRouter(registrar, undefined, { check: () => ({ code: 'PLAN_REQUIRED', message: 'perlu Advance' }) })('system:getSchemaVersion', () => { called = true; return { version: 1, tableCount: 1 }; });
    expect(await invoke('system:getSchemaVersion', { aneh: 1 })).toEqual({ success: false, error: { code: 'PLAN_REQUIRED', message: 'perlu Advance' } });
    expect(called).toBe(false);
  });
  it('kunci aplikasi diperiksa lebih dulu daripada entitlement', async () => {
    const { registrar, invoke } = fakeRegistrar();
    const check = () => ({ code: 'READ_ONLY' as const, message: 'x' });
    createRouter(registrar, { isLocked: () => true, openPrefixes: [] }, { check })('system:getSchemaVersion', () => ({ version: 1, tableCount: 1 }));
    expect(await invoke('system:getSchemaVersion')).toMatchObject({ error: { code: 'AUTH_LOCKED' } });
  });
  it('tanpa entitlement perilaku tidak berubah', async () => {
    const { registrar, invoke } = fakeRegistrar();
    registerSystem(createRouter(registrar), createTestDb());
    expect((await invoke('system:getSchemaVersion')).success).toBe(true);
  });
```

```ts
// tests/license/license-ipc.test.ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { registerLicense } from '@main/ipc/license.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { LicenseManager } from '@main/services/license/license-manager';
import { LicenseStore } from '@main/services/license/license-store';
import { payload, testKeys } from '../helpers/license';

describe('license IPC', () => {
  it('status lalu aktivasi', async () => {
    const k = testKeys();
    const license = new LicenseManager({ store: new LicenseStore(join(mkdtempSync(join(tmpdir(), 'lic-')), 'license.json')), publicKey: k.publicB64, activeBrandId: 'a', brandIds: () => ['a'], now: () => new Date(2026, 10, 1) });
    const handlers = new Map<string, (e: unknown, p: unknown) => Promise<any>>();
    const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn as never); } };
    registerLicense(createRouter(registrar, undefined, { check: (c, p) => license.check(c, p) }), license);
    expect((await handlers.get('license:status')!({}, undefined)).data).toMatchObject({ plan: 'trial', trialDaysLeft: 14 });
    expect((await handlers.get('license:activate')!({}, { key: k.sign(payload('advance')) })).data).toMatchObject({ plan: 'advance' });
    expect(await handlers.get('license:activate')!({}, { key: 'rusak' })).toMatchObject({ success: false, error: { code: 'LICENSE_INVALID' } });
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/ipc/router.test.ts tests/license/license-ipc.test.ts`
Expected: FAIL, modul `license.ipc` tidak ditemukan dan argumen `entitlement` diabaikan.

- [ ] **Step 3: Ubah router**

Di `src/main/ipc/router.ts`:

```ts
export interface RouterEntitlement {
  check(channel: ApiChannel, payload: unknown): { code: string; message: string } | null;
}

export function createRouter(registrar: Registrar, guard?: RouterGuard, entitlement?: RouterEntitlement) {
```

Di dalam `try`, sebelum `api[channel].input.parse`:

```ts
        const denied = entitlement?.check(channel, payload);
        if (denied) return { success: false, error: denied } satisfies IpcResponse<unknown>;
```

- [ ] **Step 4: Tulis IPC**

```ts
// src/main/ipc/license.ipc.ts
import type { LicenseManager } from '../services/license/license-manager';
import type { Register } from './router';

export function registerLicense(register: Register, license: LicenseManager): void {
  register('license:status', () => license.status());
  register('license:activate', ({ key, brandId }) => license.activate(key, brandId));
}
```

- [ ] **Step 5: Pasang di `src/main/index.ts`**

Tambahkan impor `registerLicense`, `LicenseManager`, `LicenseStore`, `LICENSE_PUBLIC_KEY`. Sebelum `createRouter`:

```ts
  // Penggantian kunci publik hanya untuk E2E pada build belum dikemas. Build rilis selalu memakai konstanta.
  const testPublicKey = app.isPackaged ? undefined : process.env['KERABAT_TEST_LICENSE_PUBLIC_KEY'];
  const license = new LicenseManager({
    store: new LicenseStore(join(app.getPath('userData'), 'license.json')),
    publicKey: testPublicKey ?? LICENSE_PUBLIC_KEY,
    activeBrandId: brand.id,
    brandIds: () => registry.list().map((b) => b.id),
    now: () => new Date()
  });
```

Ubah pemanggilan router:

```ts
  const register = createRouter({ handle: (channel, fn) => ipcMain.handle(channel, fn as never) }, {
    isLocked: () => { const c = currentCtx(db); return !!c && auth.isEnabled(c) && !session.unlocked; },
    openPrefixes: ['auth:', 'system:', 'brands:list', 'brands:switch', 'license:']
  }, { check: (channel, payload) => license.check(channel, payload) });
```

Setelah `registerSystem(register, db);`, tambahkan `registerLicense(register, license);`.

- [ ] **Step 6: Pastikan reset data tidak menyentuh lisensi**

Run: `npx vitest run tests/ipc/router.test.ts tests/license`
Expected: PASS

Cari handler `data:reset` di `src/main/ipc/backup.ipc.ts` dan pastikan yang dihapus hanya DB usaha, bukan isi `userData`. Bila menghapus isi `userData`, kecualikan `license.json` dan tambahkan tes untuk itu.

- [ ] **Step 7: Jalankan seluruh tes dan typecheck**

Run: `npm run typecheck`
Expected: tidak ada galat baru.

Run: `npm test`
Expected: PASS. Tes lain memanggil `createRouter` tanpa argumen ketiga, jadi tidak terpengaruh.

- [ ] **Step 8: Commit**

```bash
git add src/main/ipc/router.ts src/main/ipc/license.ipc.ts src/main/index.ts tests/ipc/router.test.ts tests/license/license-ipc.test.ts
git commit -m "feat(license): penegakan paket di router dan kanal license"
```

---

### Task 6: Status lisensi di renderer, modal upgrade, banner

**Files:**
- Create: `src/renderer/src/stores/license.ts`, `src/renderer/src/components/license/UpgradeModal.tsx`, `src/renderer/src/components/license/LicenseBanner.tsx`
- Modify: `src/renderer/src/lib/api.ts`, `src/renderer/src/lib/quick-entry.ts`, `src/renderer/src/App.tsx`
- Test: `tests/renderer/license-ui.test.tsx`

**Interfaces:**
- Consumes: `LicenseView`, `call`.
- Produces: `setAccessErrorHandler(fn: (code: 'PLAN_REQUIRED' | 'READ_ONLY', message: string) => void)`, `useLicense` dengan `{ view, upgradeOpen, refresh(): Promise<void>, setView(v), openUpgrade(), closeUpgrade() }`, `useIsBasic(): boolean`, `useReadOnly(): boolean`. `view` bernilai null berarti tanpa pembatasan tampilan.

- [ ] **Step 1: Tulis tes yang gagal**

```tsx
// tests/renderer/license-ui.test.tsx
// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LicenseBanner } from '@renderer/components/license/LicenseBanner';
import { UpgradeModal } from '@renderer/components/license/UpgradeModal';
import { call } from '@renderer/lib/api';
import { openQuickEntry, useQuickEntry } from '@renderer/lib/quick-entry';
import { useLicense } from '@renderer/stores/license';
import { useNav } from '@renderer/stores/nav';
import type { LicenseView } from '@shared/license';

const view = (o: Partial<LicenseView>): LicenseView => ({ plan: 'trial', readOnly: false, readOnlyReason: null, trialDaysLeft: 10, issuedTo: null, ...o });
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async () => ({ success: true, data: view({}) }));
  (window as any).api = { invoke };
  useLicense.setState({ view: null, upgradeOpen: false });
  useQuickEntry.setState({ open: false });
});

describe('LicenseBanner', () => {
  it('tidak tampil saat trial masih lebih dari 3 hari', () => {
    useLicense.setState({ view: view({ trialDaysLeft: 4 }) });
    const { container } = render(<LicenseBanner />);
    expect(container).toBeEmptyDOMElement();
  });
  it('tampil di 3 hari terakhir', () => {
    useLicense.setState({ view: view({ trialDaysLeft: 3 }) });
    render(<LicenseBanner />);
    expect(screen.getByRole('status')).toHaveTextContent('Masa coba tersisa 3 hari');
  });
  it('hanya baca: tautan ke Pengaturan', async () => {
    useLicense.setState({ view: view({ readOnly: true, readOnlyReason: 'trial_expired', trialDaysLeft: 0 }) });
    render(<LicenseBanner />);
    expect(screen.getByRole('status')).toHaveTextContent('Masa coba sudah berakhir');
    await userEvent.click(screen.getByRole('button', { name: 'Masukkan kunci lisensi' }));
    expect(useNav.getState().page).toBe('settings');
  });
});

describe('penanganan galat terpusat', () => {
  it('PLAN_REQUIRED membuka modal perbandingan', async () => {
    invoke.mockResolvedValueOnce({ success: false, error: { code: 'PLAN_REQUIRED', message: 'perlu Advance' } });
    render(<UpgradeModal />);
    await expect(call('journal:list', {})).rejects.toMatchObject({ code: 'PLAN_REQUIRED' });
    expect(await screen.findByRole('dialog')).toHaveTextContent('Paket Advance');
  });
  it('READ_ONLY memuat ulang status', async () => {
    invoke.mockResolvedValueOnce({ success: false, error: { code: 'READ_ONLY', message: 'hanya baca' } });
    await expect(call('transaction:list', {})).rejects.toMatchObject({ code: 'READ_ONLY' });
    await waitFor(() => expect(useLicense.getState().view).not.toBeNull());
  });
});

describe('openQuickEntry', () => {
  it('tidak membuka formulir saat hanya baca', () => {
    useLicense.setState({ view: view({ readOnly: true, readOnlyReason: 'trial_expired' }) });
    openQuickEntry('in');
    expect(useQuickEntry.getState().open).toBe(false);
  });
  it('membuka formulir saat status belum dimuat', () => {
    openQuickEntry('in');
    expect(useQuickEntry.getState().open).toBe(true);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/renderer/license-ui.test.tsx`
Expected: FAIL, modul tidak ditemukan.

- [ ] **Step 3: Ubah `src/renderer/src/lib/api.ts`**

Sebelum `call`:

```ts
type AccessCode = 'PLAN_REQUIRED' | 'READ_ONLY';
let onAccessError: ((code: AccessCode, message: string) => void) | null = null;
/** Dipakai store lisensi. Disuntik agar `api.ts` tidak mengimpor store dan tidak terjadi impor melingkar. */
export function setAccessErrorHandler(fn: (code: AccessCode, message: string) => void): void { onAccessError = fn; }
```

Ganti baris galat di `call`:

```ts
  if (!res.success) {
    const { code, message, details } = res.error!;
    if (code === 'PLAN_REQUIRED' || code === 'READ_ONLY') onAccessError?.(code, message);
    throw new AppError(code as ErrorCode, message, details);
  }
```

- [ ] **Step 4: Tulis store**

```ts
// src/renderer/src/stores/license.ts
import { create } from 'zustand';
import { useToast } from '@renderer/components/shared/Toast';
import { call, setAccessErrorHandler } from '@renderer/lib/api';
import type { LicenseView } from '@shared/license';

interface LicenseStoreState {
  view: LicenseView | null;
  upgradeOpen: boolean;
  refresh: () => Promise<void>;
  setView: (view: LicenseView) => void;
  openUpgrade: () => void;
  closeUpgrade: () => void;
}

export const useLicense = create<LicenseStoreState>((set) => ({
  view: null,
  upgradeOpen: false,
  refresh: async () => {
    try { set({ view: (await call('license:status')) ?? null }); } catch { /* Router tetap menegakkan aturan. */ }
  },
  setView: (view) => set({ view }),
  openUpgrade: () => set({ upgradeOpen: true }),
  closeUpgrade: () => set({ upgradeOpen: false })
}));

export const useIsBasic = () => useLicense((s) => s.view?.plan === 'basic');
export const useReadOnly = () => useLicense((s) => !!s.view?.readOnly);

setAccessErrorHandler((code, message) => {
  if (code === 'PLAN_REQUIRED') { useLicense.getState().openUpgrade(); return; }
  useToast.getState().show(message);
  void useLicense.getState().refresh();
});
```

- [ ] **Step 5: Tulis modal dan banner**

```tsx
// src/renderer/src/components/license/UpgradeModal.tsx
import { Modal } from '@renderer/components/shared/Modal';
import { useLicense } from '@renderer/stores/license';
import { useNav } from '@renderer/stores/nav';

const BASIC = ['Kas, rekening, dan transaksi', 'Tagihan, pelunasan, dan cetak dokumen', 'Laba Rugi, Neraca, Arus Kas, dan ekspor', 'Modal, prive, dan tutup buku tahunan', '1 usaha'];
const ADVANCE = ['Semua fitur Basic', 'Banyak usaha', 'Daftar aset baru dan atur anggaran', 'Rekonsiliasi bank', 'Buku Besar dan Neraca Saldo', 'Jurnal manual dan kelola akun', 'Kunci periode'];

export function UpgradeModal() {
  const { upgradeOpen, closeUpgrade } = useLicense();
  if (!upgradeOpen) return null;
  return (
    <Modal open title="Fitur ini tersedia di paket Advance" onClose={closeUpgrade}>
      <div className="grid grid-cols-2 gap-6">
        {[{ name: 'Paket Basic', items: BASIC }, { name: 'Paket Advance', items: ADVANCE }].map((p) => (
          <section key={p.name}>
            <h3 className="mb-2 font-semibold">{p.name}</h3>
            <ul className="list-disc space-y-1 pl-5 text-[15px]">{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
        ))}
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={closeUpgrade} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg">Tutup</button>
        <button type="button" onClick={() => { closeUpgrade(); useNav.getState().setPage('settings'); }} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">Masukkan kunci lisensi</button>
      </div>
    </Modal>
  );
}
```

```tsx
// src/renderer/src/components/license/LicenseBanner.tsx
import { useLicense } from '@renderer/stores/license';
import { useNav } from '@renderer/stores/nav';
import type { LicenseView, ReadOnlyReason } from '@shared/license';

const READ_ONLY_TEXT: Record<ReadOnlyReason, string> = {
  trial_expired: 'Masa coba sudah berakhir. Data hanya bisa dibaca.',
  corrupt: 'Data lisensi rusak. Data hanya bisa dibaca.',
  inactive_brand: 'Paket Basic hanya bisa mengubah 1 usaha. Usaha ini hanya bisa dibaca.'
};

function bannerText(v: LicenseView | null): string | null {
  if (!v) return null;
  if (v.readOnly) return READ_ONLY_TEXT[v.readOnlyReason ?? 'trial_expired'];
  if (typeof v.trialDaysLeft === 'number' && v.trialDaysLeft <= 3) return `Masa coba tersisa ${v.trialDaysLeft} hari.`;
  return null;
}

export function LicenseBanner() {
  const view = useLicense((s) => s.view);
  const text = bannerText(view);
  if (!text) return null;
  return (
    <div role="status" className="flex shrink-0 items-center justify-between gap-4 border-b border-status-warning/40 bg-status-warning/15 px-5 py-2 text-[15px]">
      <span>{text}</span>
      <button type="button" className="shrink-0 font-semibold underline" onClick={() => useNav.getState().setPage('settings')}>Masukkan kunci lisensi</button>
    </div>
  );
}
```

- [ ] **Step 6: Pasang di `App.tsx` dan `quick-entry.ts`**

Di `src/renderer/src/App.tsx`, tambahkan impor `LicenseBanner` dan `UpgradeModal`. Letakkan `<LicenseBanner />` tepat setelah `<Header />`, dan `<UpgradeModal />` tepat sebelum `<Toast />`.

Di `src/renderer/src/lib/quick-entry.ts`, tambahkan impor `useLicense` dan `useToast`, lalu ubah `openQuickEntry`:

```ts
export function openQuickEntry(mode: 'in' | 'out'): void {
  if (useLicense.getState().view?.readOnly) { useToast.getState().show('Data hanya bisa dibaca. Masukkan kunci lisensi di Pengaturan.'); return; }
  useQuickEntry.getState().openModal(mode);
}
```

Fungsi ini juga dipakai F2 dan F3 lewat `useGlobalShortcuts`, jadi pintasan ikut terjaga. Bila `quick-entry.ts` memuat kode lain di dalam `openQuickEntry`, pertahankan dan letakkan penjagaan di baris pertama.

- [ ] **Step 7: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/renderer/license-ui.test.tsx`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add src/renderer/src/stores/license.ts src/renderer/src/components/license/UpgradeModal.tsx src/renderer/src/components/license/LicenseBanner.tsx src/renderer/src/lib/api.ts src/renderer/src/lib/quick-entry.ts src/renderer/src/App.tsx tests/renderer/license-ui.test.tsx
git commit -m "feat(license): status lisensi renderer, modal upgrade, banner"
```

---

### Task 7: Halaman aktivasi

**Files:**
- Create: `src/renderer/src/components/settings/LicenseCard.tsx`
- Modify: `src/renderer/src/pages/SettingsPage.tsx`, `src/renderer/src/AppGate.tsx`
- Test: `tests/renderer/license-card.test.tsx`

**Interfaces:**
- Consumes: `useLicense`, `call('license:activate')`, `call('brands:list')`, `BrandView`.
- Produces: `LicenseCard({ onActivated?: () => void })`.

- [ ] **Step 1: Tulis tes yang gagal**

```tsx
// tests/renderer/license-card.test.tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LicenseCard } from '@renderer/components/settings/LicenseCard';
import { useLicense } from '@renderer/stores/license';
import type { LicenseView } from '@shared/license';

const trial: LicenseView = { plan: 'trial', readOnly: false, readOnlyReason: null, trialDaysLeft: 9, issuedTo: null };
const basic: LicenseView = { plan: 'basic', readOnly: false, readOnlyReason: null, trialDaysLeft: null, issuedTo: 'Toko Budi' };
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async () => ({ success: true, data: null }));
  (window as any).api = { invoke };
  useLicense.setState({ view: trial, upgradeOpen: false });
});

describe('LicenseCard', () => {
  it('menampilkan paket dan sisa hari', () => {
    render(<LicenseCard />);
    expect(screen.getByText('Masa coba, sisa 9 hari')).toBeInTheDocument();
  });
  it('menampilkan nama pembeli', () => {
    useLicense.setState({ view: basic });
    render(<LicenseCard />);
    expect(screen.getByText('Paket Basic')).toBeInTheDocument();
    expect(screen.getByText('Terdaftar atas nama Toko Budi')).toBeInTheDocument();
  });
  it('aktivasi berhasil memperbarui status', async () => {
    invoke.mockResolvedValueOnce({ success: true, data: basic });
    const done = vi.fn();
    render(<LicenseCard onActivated={done} />);
    await userEvent.type(screen.getByLabelText('Kunci lisensi'), 'kunci');
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(invoke).toHaveBeenCalledWith('license:activate', { key: 'kunci' });
    expect(await screen.findByText('Paket Basic')).toBeInTheDocument();
    expect(done).toHaveBeenCalled();
  });
  it('kunci salah menampilkan pesan', async () => {
    invoke.mockResolvedValueOnce({ success: false, error: { code: 'LICENSE_INVALID', message: 'Kunci lisensi tidak valid' } });
    render(<LicenseCard />);
    await userEvent.type(screen.getByLabelText('Kunci lisensi'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Kunci lisensi tidak valid');
  });
  it('Basic dengan banyak usaha meminta pilihan lalu mengirim brandId', async () => {
    invoke.mockImplementation(async (channel: string, input?: { brandId?: string }) => {
      if (channel === 'brands:list') return { success: true, data: [{ id: 'a', name: 'Toko A', active: true, missing: false }, { id: 'b', name: 'Toko B', active: false, missing: false }] };
      if (!input?.brandId) return { success: false, error: { code: 'LICENSE_BRAND_REQUIRED', message: 'Pilih 1 usaha aktif untuk paket Basic.' } };
      return { success: true, data: basic };
    });
    render(<LicenseCard />);
    await userEvent.type(screen.getByLabelText('Kunci lisensi'), 'kunci');
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(await screen.findByText('Usaha lain menjadi hanya baca. Pilihan ini tidak bisa diubah sendiri setelah aktivasi.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Toko B' }));
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(invoke).toHaveBeenCalledWith('license:activate', { key: 'kunci', brandId: 'b' });
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/renderer/license-card.test.tsx`
Expected: FAIL, modul tidak ditemukan.

- [ ] **Step 3: Tulis `LicenseCard`**

```tsx
// src/renderer/src/components/settings/LicenseCard.tsx
import { useState } from 'react';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { useLicense } from '@renderer/stores/license';
import type { AppError } from '@shared/errors';
import type { BrandView } from '@shared/ipc/brands';
import type { LicenseView } from '@shared/license';

function planLabel(v: LicenseView | null): string {
  if (v?.plan === 'basic') return 'Paket Basic';
  if (v?.plan === 'advance') return 'Paket Advance';
  if (v?.readOnly) return 'Masa coba berakhir';
  return `Masa coba, sisa ${v?.trialDaysLeft ?? 0} hari`;
}

export function LicenseCard({ onActivated }: { onActivated?: () => void }) {
  const view = useLicense((s) => s.view);
  const [key, setKey] = useState('');
  const [brands, setBrands] = useState<BrandView[] | null>(null);
  const [brandId, setBrandId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    try {
      const next = await call('license:activate', brandId ? { key, brandId } : { key });
      useLicense.getState().setView(next);
      setKey(''); setBrands(null); setBrandId(null); setError(null);
      useToast.getState().show('Lisensi aktif');
      onActivated?.();
    } catch (e) {
      if ((e as AppError).code === 'LICENSE_BRAND_REQUIRED') { setBrands((await call('brands:list')).filter((b) => !b.missing)); setError(null); return; }
      setError((e as Error).message);
    }
  }

  return (
    <section aria-labelledby="lic-t" className="space-y-3 rounded-xl border border-line bg-surface p-5 shadow-card">
      <h2 id="lic-t" className="text-lg">Lisensi</h2>
      <p className="font-semibold">{planLabel(view)}</p>
      {view?.issuedTo && <p className="text-fg-subtle">Terdaftar atas nama {view.issuedTo}</p>}
      {view?.plan !== 'advance' && (
        <>
          <div>
            <label htmlFor="lic-key" className="mb-1 block text-[15px] font-semibold">Kunci lisensi</label>
            <textarea id="lic-key" rows={3} value={key} onChange={(e) => setKey(e.target.value)} className="w-full rounded-md border border-line bg-surface px-3 py-2" />
          </div>
          {brands && (
            <div className="space-y-2">
              <p className="text-[15px] font-semibold">Pilih usaha aktif</p>
              <p className="text-sm text-fg-subtle">Usaha lain menjadi hanya baca. Pilihan ini tidak bisa diubah sendiri setelah aktivasi.</p>
              <ChipGroup ariaLabel="Usaha aktif" items={brands.map((b) => ({ value: b.id, label: b.name }))} value={brandId} onChange={setBrandId} />
            </div>
          )}
          {error && <p role="alert" className="text-status-error-fg">{error}</p>}
          <button type="button" onClick={() => void activate()} disabled={!key.trim() || (!!brands && !brandId)} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Aktifkan</button>
        </>
      )}
    </section>
  );
}
```

- [ ] **Step 4: Pasang di Pengaturan dan `AppGate`**

Di `src/renderer/src/pages/SettingsPage.tsx`, tambahkan impor `LicenseCard`, lalu letakkan `<LicenseCard />` tepat sebelum `<ThemePicker />`.

Di `src/renderer/src/AppGate.tsx`, tambahkan impor `LicenseCard` dan `useLicense`. Tambahkan `'activation'` ke union state, lalu ubah bagian `then`:

```ts
      .then(async (s) => {
        if (s.locked) { setState('locked'); return; }
        await useLicense.getState().refresh();
        const p = await call('business:getProfile');
        if (p?.isSetupCompleted) { setState('ready'); return; }
        // Trial habis sebelum onboarding selesai: business:setup diblokir, jadi aktivasi dulu.
        setState(useLicense.getState().view?.readOnly ? 'activation' : 'onboarding');
      })
```

Sebelum `return <App />;`:

```tsx
  if (state === 'activation') return <main className="mx-auto max-w-lg p-8"><LicenseCard onActivated={load} /></main>;
```

- [ ] **Step 5: Jalankan tes, pastikan lulus**

Run: `npx vitest run tests/renderer/license-card.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

`SettingsPage.tsx` memiliki perubahan `BrandManager` yang mungkin belum di-commit. Periksa dengan `git diff src/renderer/src/pages/SettingsPage.tsx`. Bila perubahan orang lain masih ada, jangan menambahkan berkas itu ke commit ini dan beri tahu pengguna.

```bash
git add src/renderer/src/components/settings/LicenseCard.tsx src/renderer/src/AppGate.tsx tests/renderer/license-card.test.tsx
git commit -m "feat(license): kartu aktivasi di Pengaturan dan layar aktivasi"
```

---

### Task 8: Pembatasan tampilan per paket

**Files:**
- Modify: `src/renderer/src/pages/advanced/AdvancedAccountingPage.tsx`, `src/renderer/src/pages/advanced/ClosingTab.tsx`, `src/renderer/src/pages/AssetsPage.tsx`, `src/renderer/src/components/brand/BrandSwitcher.tsx`, `src/renderer/src/pages/CashPage.tsx`, `src/renderer/src/pages/BillsPage.tsx`, `src/renderer/src/pages/TransactionsPage.tsx`, `src/renderer/src/components/dashboard/DashboardHeader.tsx`
- Test: `tests/renderer/plan-gating.test.tsx`

**Interfaces:**
- Consumes: `useIsBasic()`, `useReadOnly()`, `useLicense.getState().openUpgrade()`.

Akuntansi Lanjutan berisi tab "Tutup Buku & Kunci Periode". Tutup buku wajib tetap terbuka di Basic, jadi halaman ini tidak boleh dikunci utuh.

- [ ] **Step 1: Tulis tes yang gagal**

```tsx
// tests/renderer/plan-gating.test.tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandSwitcher } from '@renderer/components/brand/BrandSwitcher';
import { AssetsPage } from '@renderer/pages/AssetsPage';
import { AdvancedAccountingPage } from '@renderer/pages/advanced/AdvancedAccountingPage';
import { useLicense } from '@renderer/stores/license';
import type { LicenseView } from '@shared/license';

const view = (plan: LicenseView['plan'], readOnly = false): LicenseView => ({ plan, readOnly, readOnlyReason: readOnly ? 'trial_expired' : null, trialDaysLeft: null, issuedTo: null });
const brands = [{ id: 'a', name: 'Toko A', active: true, missing: false }];
beforeEach(() => {
  (window as any).api = { invoke: vi.fn(async (c: string) => ({ success: true, data: c === 'brands:list' ? brands : c === 'business:getProfile' ? null : [] })) };
  useLicense.setState({ view: view('basic'), upgradeOpen: false });
});

describe('Akuntansi Lanjutan', () => {
  it('Basic membuka tab tutup buku dan tab lain berlabel Advance', async () => {
    render(<AdvancedAccountingPage />);
    expect(await screen.findByRole('button', { name: /^Tutup buku \d+$/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Buku Besar · Advance' }));
    expect(useLicense.getState().upgradeOpen).toBe(true);
    expect(screen.getByRole('button', { name: /^Tutup buku \d+$/ })).toBeInTheDocument();
  });
  it('Advance tanpa label', () => {
    useLicense.setState({ view: view('advance') });
    render(<AdvancedAccountingPage />);
    expect(screen.getByRole('button', { name: 'Buku Besar' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('hanya baca menonaktifkan tutup buku', async () => {
    useLicense.setState({ view: view('trial', true) });
    render(<AdvancedAccountingPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Tutup Buku & Kunci Periode' }));
    expect(screen.getByRole('button', { name: /^Tutup buku \d+$/ })).toBeDisabled();
  });
});

describe('Aset dan anggaran', () => {
  it('Basic: tambah aset membuka modal, penyusutan tetap ada', async () => {
    render(<AssetsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Tambah aset · Advance' }));
    expect(useLicense.getState().upgradeOpen).toBe(true);
    expect(screen.getByRole('button', { name: 'Hitung penyusutan sampai bulan ini' })).toBeEnabled();
  });
  it('Basic: anggaran kosong menampilkan ajakan dan tanpa formulir', async () => {
    render(<AssetsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Anggaran biaya' }));
    expect(screen.queryByRole('button', { name: 'Simpan anggaran' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Atur anggaran · Advance' }));
    expect(useLicense.getState().upgradeOpen).toBe(true);
  });
});

describe('Pemilih usaha', () => {
  it('Basic: tambah usaha membuka modal', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tambah usaha · Advance' }));
    expect(useLicense.getState().upgradeOpen).toBe(true);
  });
});
```

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run tests/renderer/plan-gating.test.tsx`
Expected: FAIL, label `· Advance` tidak ditemukan.

- [ ] **Step 3: Ubah `AdvancedAccountingPage.tsx`**

```tsx
import { useState } from 'react';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useIsBasic, useLicense } from '@renderer/stores/license';
import { ChartOfAccountsTab } from './ChartOfAccountsTab';
import { ClosingTab } from './ClosingTab';
import { JournalTab } from './JournalTab';
import { LedgerTab } from './LedgerTab';
import { TrialBalanceTab } from './TrialBalanceTab';

type Sub = 'ledger' | 'tb' | 'journal' | 'coa' | 'closing';
const ITEMS: { value: Sub; label: string }[] = [{ value: 'ledger', label: 'Buku Besar' }, { value: 'tb', label: 'Neraca Saldo' }, { value: 'journal', label: 'Buku Jurnal' }, { value: 'coa', label: 'Bagan Akun' }, { value: 'closing', label: 'Tutup Buku & Kunci Periode' }];

export function AdvancedAccountingPage() {
  const basic = useIsBasic();
  const [sub, setSub] = useState<Sub>(basic ? 'closing' : 'ledger');
  const locked = (v: Sub) => basic && v !== 'closing';
  const items = ITEMS.map((i) => (locked(i.value) ? { ...i, label: `${i.label} · Advance` } : i));
  const change = (v: Sub) => { if (locked(v)) useLicense.getState().openUpgrade(); else setSub(v); };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-4">
        <ChipGroup ariaLabel="Bagian akuntansi lanjutan" value={sub} onChange={change} items={items} />
        <p className="text-sm text-fg-muted">Untuk pengguna yang paham pembukuan (akuntan). Pencatatan harian tidak memerlukannya.</p>
      </div>
      <div className="min-h-0 flex-1">
        {sub === 'ledger' && <LedgerTab />}
        {sub === 'tb' && <TrialBalanceTab />}
        {sub === 'journal' && <JournalTab />}
        {sub === 'coa' && <ChartOfAccountsTab />}
        {sub === 'closing' && <ClosingTab />}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Ubah `ClosingTab.tsx`**

Tambahkan impor dan nilai ini:

```tsx
import { useIsBasic, useLicense, useReadOnly } from '@renderer/stores/license';
```

```tsx
  const basic = useIsBasic();
  const readOnly = useReadOnly();
```

Baris pertama `toggle`:

```tsx
    if (basic) { useLicense.getState().openUpgrade(); return; }
```

Kolom aksi:

```tsx
    { key: 'action', header: 'Aksi', width: '160px', cell: (p) => <button type="button" className="underline disabled:opacity-60" disabled={readOnly} onClick={() => toggle(p)}>{p.status === 'OPEN' ? 'Kunci' : 'Buka kunci'}{basic ? ' · Advance' : ''}</button> }
```

Tombol tutup buku:

```tsx
        <button type="button" disabled={readOnly} onClick={() => setConfirm(true)} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary disabled:opacity-60">Tutup buku {year}</button>
```

- [ ] **Step 5: Ubah `AssetsPage.tsx`**

Tambahkan impor `useIsBasic`, `useLicense`, `useReadOnly`. Di dalam komponen:

```tsx
  const basic = useIsBasic();
  const readOnly = useReadOnly();
```

Ganti tombol di baris 132-133:

```tsx
            <button type="button" className={`${btn} disabled:opacity-60`} disabled={readOnly} onClick={() => { if (basic) useLicense.getState().openUpgrade(); else setAdding((v) => !v); }}>Tambah aset{basic ? ' · Advance' : ''}</button>
            <button type="button" className={`${btn} disabled:opacity-60`} disabled={readOnly} onClick={runDepreciation}>Hitung penyusutan sampai bulan ini</button>
```

Ganti `<aside>` anggaran di baris 183-188:

```tsx
          {basic ? (
            <aside className="w-[340px] shrink-0 space-y-3 overflow-y-auto rounded-xl border border-line bg-surface shadow-card p-4">
              <p className="text-[15px] font-semibold">{budgets.length > 0 ? 'Anggaran hanya bisa dibaca di paket Basic' : 'Atur batas biaya bulanan di paket Advance'}</p>
              {budgets.length === 0 && <button type="button" className={btn} onClick={() => useLicense.getState().openUpgrade()}>Atur anggaran · Advance</button>}
            </aside>
          ) : (
            <aside className="w-[340px] shrink-0 space-y-3 overflow-y-auto rounded-xl border border-line bg-surface shadow-card p-4">
              <p className="text-[15px] font-semibold">Batasi biaya bulan ini</p>
              <ChipGroup ariaLabel="Jenis biaya" items={expenseAccounts.map((a) => ({ value: a.id, label: a.name }))} value={budAcc} onChange={setBudAcc} />
              <CurrencyInput label="Batas biaya sebulan" value={budAmount} onChange={setBudAmount} />
              <button type="button" disabled={readOnly} onClick={saveBudget} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Simpan anggaran</button>
            </aside>
          )}
```

Nomor baris mengacu pada keadaan saat rencana ditulis. Berkas ini sedang berubah, jadi cocokkan lewat isi tombolnya.

- [ ] **Step 6: Ubah `BrandSwitcher.tsx`**

Tambahkan impor `useIsBasic`, `useLicense`, `useReadOnly`, lalu `const basic = useIsBasic(); const readOnly = useReadOnly();` di awal komponen. Ganti tombol tambah:

```tsx
          <button type="button" disabled={readOnly} onClick={() => { setOpen(false); if (basic) useLicense.getState().openUpgrade(); else setAdding(true); }} className="min-h-[44px] rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Tambah usaha{basic ? ' · Advance' : ''}</button>
```

Urutan `readOnly` dan `basic` di sini tetap benar untuk usaha non-aktif Basic: tombol dinonaktifkan, dan `brands:create` tetap ditolak router.

- [ ] **Step 7: Nonaktifkan tombol tulis utama lainnya**

Di setiap berkas berikut, tambahkan `const readOnly = useReadOnly();` dengan impor dari `@renderer/stores/license`, lalu tambahkan `disabled={readOnly}` dan kelas `disabled:opacity-60`:

- `src/renderer/src/pages/CashPage.tsx`: tombol `Tambah Modal`, `Ambil Uang Pribadi`, `Tambah rekening`.
- `src/renderer/src/pages/BillsPage.tsx`: kedua tombol `Tambah tagihan`.
- `src/renderer/src/pages/TransactionsPage.tsx`: `Catat Uang Masuk`, `Catat Uang Keluar`, `Catat uang masuk pertama`.
- `src/renderer/src/components/dashboard/DashboardHeader.tsx`: `Catat Uang Masuk`, `Catat Uang Keluar`.

Contoh untuk `CashPage.tsx`:

```tsx
          <button type="button" className={`${btn} disabled:opacity-60`} disabled={readOnly} onClick={() => setEquity('capital')}>Tambah Modal</button>
```

Contoh untuk `DashboardHeader.tsx`:

```tsx
          <button type="button" disabled={readOnly} onClick={() => openQuickEntry('in')} title="Penjualan, pembayaran dari pelanggan" className={`${ACTION} bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60`}>
```

- [ ] **Step 8: Jalankan tes**

Run: `npx vitest run tests/renderer/plan-gating.test.tsx`
Expected: PASS

Run: `npm run typecheck`
Expected: tidak ada galat baru.

Run: `npm test`
Expected: PASS. `view` bernilai null pada tes lama, jadi tampilan tidak berubah.

- [ ] **Step 9: Commit**

Sebelum `git add`, jalankan `git diff --stat` untuk berkas di bawah. Bila `AssetsPage.tsx` atau berkas lain masih memuat perubahan orang lain, jangan di-commit dan tanyakan pengguna.

```bash
git add src/renderer/src/pages/advanced/AdvancedAccountingPage.tsx src/renderer/src/pages/advanced/ClosingTab.tsx src/renderer/src/pages/AssetsPage.tsx src/renderer/src/components/brand/BrandSwitcher.tsx src/renderer/src/pages/CashPage.tsx src/renderer/src/pages/BillsPage.tsx src/renderer/src/pages/TransactionsPage.tsx src/renderer/src/components/dashboard/DashboardHeader.tsx tests/renderer/plan-gating.test.tsx
git commit -m "feat(license): pembatasan tampilan per paket"
```

---

### Task 9: E2E dan dokumentasi

**Files:**
- Create: `tests/e2e/license.spec.ts`
- Modify: `README.md`, `docs/PRD.md`, `docs/SECURITY.md`

- [ ] **Step 1: Tulis E2E**

```ts
// tests/e2e/license.spec.ts
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import { payload, testKeys } from '../helpers/license';

// Jalankan `npm run build` lebih dulu. Kunci publik uji hanya berlaku pada build belum dikemas.
const keys = testKeys();
const expiredUserData = () => {
  const dir = mkdtempSync(join(tmpdir(), 'kerabat-license-'));
  const old = new Date(Date.now() - 30 * 86_400_000).toISOString();
  writeFileSync(join(dir, 'license.json'), JSON.stringify({ trialStartedAt: old, lastSeen: old, key: null, basicBrandId: null }));
  return dir;
};
const launch = (userData: string) => electron.launch({
  args: ['.', `--user-data-dir=${userData}`],
  env: { ...process.env, KERABAT_TEST_LICENSE_PUBLIC_KEY: keys.publicB64 } as Record<string, string>
});
type Res = { success: boolean; error?: { code: string } };
const invoke = (win: Awaited<ReturnType<Awaited<ReturnType<typeof launch>>['firstWindow']>>, channel: string, input?: unknown) =>
  win.evaluate(([c, i]) => (window as unknown as { api: { invoke(c: unknown, i: unknown): Promise<Res> } }).api.invoke(c, i), [channel, input] as const);

test('trial habis: tulis diblokir, ekspor dan cadangan tidak diblokir, aktivasi membuka tulis', async () => {
  const app = await launch(expiredUserData());
  const win = await app.firstWindow();
  await expect(win.getByLabel('Kunci lisensi')).toBeVisible();

  expect((await invoke(win, 'business:setup', { name: 'Toko E2E', businessType: 'RETAIL' })).error?.code).toBe('READ_ONLY');
  expect((await invoke(win, 'backup:create')).error?.code).not.toBe('READ_ONLY');
  expect((await invoke(win, 'export:report', { report: 'profitLoss', format: 'xlsx' })).error?.code).not.toBe('READ_ONLY');

  await win.getByLabel('Kunci lisensi').fill('kunci-palsu');
  await win.getByRole('button', { name: 'Aktifkan' }).click();
  await expect(win.getByRole('alert')).toContainText('Kunci lisensi tidak valid');

  await win.getByLabel('Kunci lisensi').fill(keys.sign(payload('basic')));
  await win.getByRole('button', { name: 'Aktifkan' }).click();
  await expect(win.getByLabel('Kunci lisensi')).toBeHidden();

  expect((await invoke(win, 'journal:list', {})).error?.code).toBe('PLAN_REQUIRED');
  expect((await invoke(win, 'business:setup', { name: 'Toko E2E', businessType: 'RETAIL' })).error?.code).not.toBe('READ_ONLY');
  await app.close();
});
```

- [ ] **Step 2: Jalankan E2E**

Run: `npm run build`
Expected: berhasil.

Run: `npx playwright test tests/e2e/license.spec.ts`
Expected: PASS. Selanjutnya jalankan `npx playwright test tests/e2e/smoke.spec.ts` untuk memastikan alur pemasangan baru tidak berubah.

- [ ] **Step 3: Perbarui dokumentasi**

Di `README.md`, tambahkan bagian ini sebelum `## 🎯 Nilai Utama & Filosofi Desain`:

```markdown
## 🎟️ Paket

| Paket | Isi |
|---|---|
| **Free 14 hari** | Semua fitur Advance. Setelah 14 hari, data hanya bisa dibaca sampai kunci diaktifkan. |
| **Basic** | Pembukuan harian, tagihan, laporan inti, ekspor, tutup buku, cadangan. 1 usaha. |
| **Advance** | Semua fitur Basic, banyak usaha, aset baru, anggaran, rekonsiliasi bank, Buku Besar, Neraca Saldo, jurnal manual, kelola akun, kunci periode. |

Lisensi sekali bayar dan diaktifkan dengan kunci tanpa internet. Klaim tanpa login, tanpa cloud, dan tanpa telemetri tetap berlaku.
```

Di `docs/PRD.md`, tambahkan bagian `Paket dan Lisensi` di akhir berkas dengan tautan ke `docs/superpowers/specs/2026-11-04-license-plans-design.md` dan tabel paket yang sama.

Di `docs/SECURITY.md`, tambahkan bagian ini di akhir berkas:

```markdown
## Lisensi

- Kunci lisensi ditandatangani Ed25519. Aplikasi hanya menyimpan kunci publik dan memverifikasi tanpa internet.
- Kunci privat tidak pernah masuk repositori atau installer.
- `KERABAT_TEST_LICENSE_PUBLIC_KEY` hanya berlaku bila `app.isPackaged` bernilai false, untuk E2E.
- Hak akses ditegakkan di router IPC, bukan di renderer.
- Batasan yang diterima: menghapus `license.json` mengulang trial, aplikasi yang di-patch bisa melewati pemeriksaan, dan kunci bisa dibagikan.
```

- [ ] **Step 4: Commit**

```bash
git add tests/e2e/license.spec.ts README.md docs/PRD.md docs/SECURITY.md
git commit -m "test(license): E2E aktivasi dan dokumentasi paket"
```
