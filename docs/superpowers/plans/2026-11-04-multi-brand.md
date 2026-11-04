# Multi Usaha/Brand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Satu pengguna bisa punya beberapa usaha dengan pembukuan terpisah penuh dan berpindah lewat pemilih di sidebar.

**Architecture:** Satu file SQLite per brand. `userData/brands.json` mendaftar brand dan brand aktif; brand pertama memakai `kerabat_finance.db` yang sekarang (`dir: "."`, tanpa pemindahan berkas). `index.ts` membaca registri untuk memilih berkas DB dan folder cadangan sebelum membuat `DbHolder`. Ganti brand menulis `activeId` lalu `app.relaunch()` (pola sama dengan pemulihan cadangan).

**Tech Stack:** Electron, better-sqlite3, TypeScript, zod, React, vitest (+ jsdom).

Spesifikasi: `docs/superpowers/specs/2026-11-04-multi-brand-design.md`.

## Global Constraints

- Registri: `userData/brands.json` berisi `{ activeId, brands: [{ id, name, dir }] }`; `dir` hanya `"."` atau `brands/<id>` dengan `<id>` cocok `/^[A-Za-z0-9-]+$/`; nilai lain dianggap berkas rusak.
- Brand pertama: `dir: "."`, `id: "default"`, nama bawaan `Usaha Saya`; tidak ada berkas yang dipindah.
- Brand baru: `userData/brands/<id>/kerabat_finance.db` dan `userData/brands/<id>/backups`.
- Nama brand 1-80 karakter, unik tanpa membedakan huruf besar/kecil.
- Hapus brand: hanya non-aktif dan harus mengetik nama brand; brand dengan `dir: "."` hanya dihapus berkas DB (`kerabat_finance.db`, `-wal`, `-shm`) dan `backups`-nya, tidak pernah folder `userData`.
- `brands:list` dan `brands:switch` bisa dipakai saat terkunci; `brands:create`, `brands:rename`, `brands:delete` hanya saat terbuka.
- Brand baru yang kosong otomatis masuk onboarding yang sudah ada (`business:setup`); nama dari modal "Tambah usaha" mengisi awal kolom nama onboarding.
- Teks UI berbahasa Indonesia sehari-hari.
- Perintah uji: `npx vitest run <berkas>`; cek tipe: `npm run typecheck`.

## Struktur Berkas

| Berkas | Tanggung jawab |
|---|---|
| Create `src/shared/ipc/brands.ts` | Skema kanal `brands:*`, tipe `BrandView`, `DEFAULT_BRAND_NAME` |
| Modify `src/shared/ipc/index.ts` | Menggabungkan `brandsApi` |
| Create `src/main/services/brands/brand-registry.ts` | `BrandRegistry` (baca/tulis `brands.json`, buat, ganti nama, pindah, hapus) |
| Create `src/main/services/brands/brand-db.ts` | `setBusinessNameInFile(file, name)` untuk brand tidak aktif |
| Create `src/main/ipc/brands.ipc.ts` | `registerBrands(register, registry, deps)` |
| Modify `src/main/index.ts` | Memilih DB/cadangan dari registri, mendaftarkan kanal, `openPrefixes` |
| Create `src/renderer/src/components/brand/BrandSwitcher.tsx`, `AddBrandModal.tsx` | Pemilih brand di sidebar dan modal tambah |
| Modify `src/renderer/src/components/layout/SidebarNavigation.tsx` | Memasang pemilih di atas menu |
| Modify `src/renderer/src/pages/OnboardingPage.tsx` | Mengisi awal nama usaha dari brand aktif |
| Create `src/renderer/src/components/settings/BrandManager.tsx`; modify `src/renderer/src/pages/SettingsPage.tsx` | Kelola usaha: ganti nama, hapus |
| Modify `src/renderer/src/pages/LockScreen.tsx` | Ganti usaha dari layar kunci |
| Tests: `tests/brands/*.test.ts`, `tests/renderer/brand-*.test.tsx`, `tests/renderer/lock-brand.test.tsx` | Pengujian |
| Modify `docs/RELEASE_CHECKLIST.md`, spesifikasi multi brand | Dokumentasi |

Catatan keputusan (menyempurnakan spesifikasi): `BrandRegistry` memakai `node:fs` asli dengan folder sementara pada uji (bukan `fs` yang disuntik); pemilih brand berupa modal, bukan dropdown, karena sidebar dan tabel memotong elemen yang meluber. Rename brand aktif memperbarui `businesses.name` lewat `BusinessService`; rename brand tidak aktif lewat `setBusinessNameInFile`. `brands:list` menyelaraskan nama brand aktif dari `businesses.name` (sumber kebenaran nama).

---

### Task 1: Skema kanal dan `BrandRegistry`

**Files:**
- Create: `src/shared/ipc/brands.ts`
- Modify: `src/shared/ipc/index.ts`
- Create: `src/main/services/brands/brand-registry.ts`
- Test: `tests/brands/brand-registry.test.ts`

**Interfaces:**
- Consumes: `out` dari `src/shared/ipc/define.ts`, `AppError` dari `@shared/errors`, `newId` dari `@main/utils/id`.
- Produces:
  - `BrandView { id: string; name: string; active: boolean; missing: boolean }`, `DEFAULT_BRAND_NAME = 'Usaha Saya'`, `brandsApi` (kanal `brands:list|switch|create|rename|delete`).
  - `class BrandRegistry(root: string, genId?: () => string)` dengan: `active(): BrandEntry`, `get(id): BrandEntry | undefined`, `list(): BrandInfo[]`, `dbFile(b: BrandEntry): string`, `backupDir(b: BrandEntry): string`, `create(name): BrandEntry`, `rename(id, name): BrandEntry`, `syncName(id, name): void`, `switchTo(id): void`, `remove(id): void`.
  - `BrandEntry { id: string; name: string; dir: string }`, `BrandInfo extends BrandEntry { active: boolean; missing: boolean }`.

- [ ] **Step 1: Tulis uji yang gagal**

Buat `tests/brands/brand-registry.test.ts`:

```ts
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BrandRegistry } from '@main/services/brands/brand-registry';
import { expectCode } from '../helpers/expect-code';

let root: string;
const seq = () => { let n = 0; return () => `id${++n}`; };
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'brands-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe('BrandRegistry', () => {
  it('bootstrap: brand pertama memakai kerabat_finance.db di root dan ditulis ke brands.json', () => {
    const r = new BrandRegistry(root, seq());
    expect(r.active()).toEqual({ id: 'default', name: 'Usaha Saya', dir: '.' });
    expect(r.dbFile(r.active())).toBe(join(root, '.', 'kerabat_finance.db'));
    expect(r.backupDir(r.active())).toBe(join(root, '.', 'backups'));
    expect(JSON.parse(readFileSync(join(root, 'brands.json'), 'utf8')).activeId).toBe('default');
  });

  it('berkas rusak atau dir berbahaya: kembali ke brand pertama', () => {
    writeFileSync(join(root, 'brands.json'), '{bukan json');
    expect(new BrandRegistry(root, seq()).list()).toHaveLength(1);
    writeFileSync(join(root, 'brands.json'), JSON.stringify({ activeId: 'x', brands: [{ id: 'x', name: 'X', dir: '../luar' }] }));
    const r = new BrandRegistry(root, seq());
    expect(r.list().map((b) => b.id)).toEqual(['default']);
  });

  it('create: membuat folder, mendaftar, dan tersimpan', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('  Toko Kopi ');
    expect(b).toEqual({ id: 'id1', name: 'Toko Kopi', dir: 'brands/id1' });
    expect(existsSync(join(root, 'brands', 'id1'))).toBe(true);
    expect(r.dbFile(b)).toBe(join(root, 'brands/id1', 'kerabat_finance.db'));
    expect(new BrandRegistry(root, seq()).list().map((x) => x.name)).toEqual(['Usaha Saya', 'Toko Kopi']);
  });

  it('nama kosong, terlalu panjang, atau kembar ditolak', () => {
    const r = new BrandRegistry(root, seq());
    r.create('Toko Kopi');
    expectCode(() => r.create('   '), 'VALIDATION_ERROR');
    expectCode(() => r.create('a'.repeat(81)), 'VALIDATION_ERROR');
    expectCode(() => r.create('toko KOPI'), 'VALIDATION_ERROR');
  });

  it('rename: berhasil, dan nama brand lain ditolak', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    expect(r.rename(b.id, 'Kopi Senja').name).toBe('Kopi Senja');
    expectCode(() => r.rename(b.id, 'Usaha Saya'), 'VALIDATION_ERROR');
    expectCode(() => r.rename('tidak-ada', 'Baru'), 'NOT_FOUND');
    expect(r.rename(b.id, 'KOPI senja').name).toBe('KOPI senja');
  });

  it('switchTo: mengganti brand aktif dan tersimpan; id tidak dikenal ditolak', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    r.switchTo(b.id);
    expect(new BrandRegistry(root, seq()).active().id).toBe('id1');
    expectCode(() => r.switchTo('tidak-ada'), 'NOT_FOUND');
  });

  it('folder brand hilang: ditandai missing, tidak bisa dipilih, aktif jatuh ke brand yang ada', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    r.switchTo(b.id);
    rmSync(join(root, 'brands', 'id1'), { recursive: true });
    const again = new BrandRegistry(root, seq());
    expect(again.active().id).toBe('default');
    expect(again.list().find((x) => x.id === 'id1')?.missing).toBe(true);
    expectCode(() => again.switchTo('id1'), 'NOT_FOUND');
  });

  it('remove: brand non-aktif dihapus beserta foldernya; brand aktif ditolak', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    writeFileSync(join(root, 'brands', 'id1', 'kerabat_finance.db'), 'x');
    r.remove(b.id);
    expect(existsSync(join(root, 'brands', 'id1'))).toBe(false);
    expect(r.list().map((x) => x.id)).toEqual(['default']);
    expectCode(() => r.remove('default'), 'VALIDATION_ERROR');
    expectCode(() => r.remove('tidak-ada'), 'NOT_FOUND');
  });

  it('remove brand pertama: hanya berkas DB dan backups, bukan folder userData', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    r.switchTo(b.id);
    for (const f of ['kerabat_finance.db', 'kerabat_finance.db-wal', 'kerabat_finance.db-shm', 'lain.txt']) writeFileSync(join(root, f), 'x');
    mkdirSync(join(root, 'backups')); writeFileSync(join(root, 'backups', 'a.db'), 'x');
    r.remove('default');
    for (const f of ['kerabat_finance.db', 'kerabat_finance.db-wal', 'kerabat_finance.db-shm', 'backups']) expect(existsSync(join(root, f))).toBe(false);
    expect(existsSync(join(root, 'lain.txt'))).toBe(true);
    expect(existsSync(join(root, 'brands.json'))).toBe(true);
    expect(existsSync(join(root, 'brands', 'id1'))).toBe(true);
  });

  it('syncName: mengubah nama brand, mengabaikan nama kosong', () => {
    const r = new BrandRegistry(root, seq());
    r.syncName('default', ' Toko Berkah ');
    expect(r.active().name).toBe('Toko Berkah');
    r.syncName('default', '   ');
    expect(r.active().name).toBe('Toko Berkah');
    expect(new BrandRegistry(root, seq()).active().name).toBe('Toko Berkah');
  });
});
```
- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/brands/brand-registry.test.ts`
Expected: FAIL, "Failed to resolve import ... brand-registry".

- [ ] **Step 3: Skema kanal**

Buat `src/shared/ipc/brands.ts`:

```ts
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
```

Di `src/shared/ipc/index.ts` tambah impor `import { brandsApi } from './brands';` (urut alfabet setelah `backup`) dan tambahkan `...brandsApi` ke objek `api`:

```ts
export const api = { ...coreApi, ...cashApi, ...billingApi, ...equityAssetsApi, ...reportsApi, ...dashboardApi, ...backupApi, ...authApi, ...brandsApi };
```

- [ ] **Step 4: Implementasi registri**

Buat `src/main/services/brands/brand-registry.ts`:

```ts
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import { DEFAULT_BRAND_NAME } from '@shared/ipc/brands';
import { newId } from '@main/utils/id';

export interface BrandEntry { id: string; name: string; dir: string }
export interface BrandInfo extends BrandEntry { active: boolean; missing: boolean }

const DB_NAME = 'kerabat_finance.db';
const DIR_RE = /^brands\/[A-Za-z0-9-]+$/;
const FileSchema = z.object({
  activeId: z.string(),
  brands: z.array(z.object({ id: z.string().min(1), name: z.string().min(1), dir: z.string().min(1) })).min(1)
});
type State = { activeId: string; brands: BrandEntry[] };

const FIRST: BrandEntry = { id: 'default', name: DEFAULT_BRAND_NAME, dir: '.' };

export class BrandRegistry {
  private state: State;
  private readonly file: string;

  constructor(private readonly root: string, private readonly genId: () => string = newId) {
    this.file = join(root, 'brands.json');
    this.state = this.load();
  }

  private folderExists(b: BrandEntry): boolean { return b.dir === '.' || existsSync(join(this.root, b.dir)); }
  private save(): void { writeFileSync(this.file, JSON.stringify(this.state, null, 2), 'utf8'); }

  private load(): State {
    let state: State | null = null;
    try {
      const parsed = FileSchema.parse(JSON.parse(readFileSync(this.file, 'utf8')));
      const ok = parsed.brands.every((b) => b.dir === '.' || DIR_RE.test(b.dir)) && parsed.brands.some((b) => b.id === parsed.activeId);
      if (ok) state = parsed;
    } catch { /* berkas belum ada atau rusak */ }
    if (!state) { state = { activeId: FIRST.id, brands: [{ ...FIRST }] }; mkdirSync(this.root, { recursive: true }); this.state = state; this.save(); return state; }
    const active = state.brands.find((b) => b.id === state!.activeId)!;
    if (!this.folderExists(active)) {
      state.activeId = (state.brands.find((b) => this.folderExists(b)) ?? state.brands[0]).id;
      this.state = state; this.save();
    }
    return state;
  }

  active(): BrandEntry { return this.state.brands.find((b) => b.id === this.state.activeId)!; }
  get(id: string): BrandEntry | undefined { return this.state.brands.find((b) => b.id === id); }
  list(): BrandInfo[] { return this.state.brands.map((b) => ({ ...b, active: b.id === this.state.activeId, missing: !this.folderExists(b) })); }
  dbFile(b: BrandEntry): string { return join(this.root, b.dir, DB_NAME); }
  backupDir(b: BrandEntry): string { return join(this.root, b.dir, 'backups'); }

  private cleanName(name: string, exceptId?: string): string {
    const n = name.trim();
    if (n.length < 1 || n.length > 80) throw new AppError('VALIDATION_ERROR', 'Nama usaha harus 1 sampai 80 karakter');
    if (this.state.brands.some((b) => b.id !== exceptId && b.name.toLowerCase() === n.toLowerCase())) throw new AppError('VALIDATION_ERROR', 'Nama usaha sudah dipakai');
    return n;
  }
  private need(id: string): BrandEntry {
    const b = this.get(id);
    if (!b) throw new AppError('NOT_FOUND', 'Usaha tidak ditemukan', { id });
    return b;
  }

  create(name: string): BrandEntry {
    const clean = this.cleanName(name);
    const id = this.genId();
    const entry: BrandEntry = { id, name: clean, dir: `brands/${id}` };
    mkdirSync(join(this.root, entry.dir), { recursive: true });
    this.state.brands.push(entry); this.save();
    return entry;
  }

  rename(id: string, name: string): BrandEntry {
    const b = this.need(id);
    b.name = this.cleanName(name, id); this.save();
    return b;
  }

  /** Menyelaraskan nama dari profil usaha di DB; tanpa pemeriksaan kembar, nama kosong diabaikan. */
  syncName(id: string, name: string): void {
    const b = this.get(id); const n = name.trim().slice(0, 80);
    if (!b || !n || b.name === n) return;
    b.name = n; this.save();
  }

  switchTo(id: string): void {
    const b = this.need(id);
    if (!this.folderExists(b)) throw new AppError('NOT_FOUND', 'Berkas usaha tidak ditemukan', { id });
    this.state.activeId = id; this.save();
  }

  remove(id: string): void {
    const b = this.need(id);
    if (id === this.state.activeId) throw new AppError('VALIDATION_ERROR', 'Usaha yang sedang dipakai tidak bisa dihapus');
    if (b.dir === '.') {
      for (const f of [DB_NAME, `${DB_NAME}-wal`, `${DB_NAME}-shm`]) rmSync(join(this.root, f), { force: true });
      rmSync(join(this.root, 'backups'), { recursive: true, force: true });
    } else rmSync(join(this.root, b.dir), { recursive: true, force: true });
    this.state.brands = this.state.brands.filter((x) => x.id !== id); this.save();
  }
}
```

- [ ] **Step 5: Jalankan uji dan typecheck**

Run: `npx vitest run tests/brands/brand-registry.test.ts`
Expected: PASS (10 uji).
Run: `npm run typecheck`
Expected: tanpa galat tipe.

- [ ] **Step 6: Commit**

```bash
git add src/shared/ipc/brands.ts src/shared/ipc/index.ts src/main/services/brands/brand-registry.ts tests/brands/brand-registry.test.ts
git commit -m "feat(brands): registri brand berbasis brands.json"
```

---

### Task 2: IPC `brands:*` dan pemasangan di `index.ts`

**Files:**
- Create: `src/main/services/brands/brand-db.ts`
- Create: `src/main/ipc/brands.ipc.ts`
- Modify: `src/main/index.ts`
- Test: `tests/brands/brands-ipc.test.ts`, `tests/brands/brand-db.test.ts`

**Interfaces:**
- Consumes: `BrandRegistry` (Task 1), `Register`/`createRouter` (`src/main/ipc/router.ts`), `openDatabase` (`src/main/database/connection.ts`).
- Produces:
  - `setBusinessNameInFile(file: string, name: string): void`
  - `interface BrandsDeps { currentName(): string | undefined; setBusinessName(file: string, name: string, isActive: boolean): void; relaunch(): void }`
  - `registerBrands(register: Register, registry: BrandRegistry, deps: BrandsDeps): void`

- [ ] **Step 1: Tulis uji yang gagal**

Buat `tests/brands/brand-db.test.ts`:

```ts
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase } from '@main/database/connection';
import { setBusinessNameInFile } from '@main/services/brands/brand-db';
import { makeFileDb } from '../helpers/file-db';

describe('setBusinessNameInFile', () => {
  const made: ReturnType<typeof makeFileDb>[] = [];
  afterEach(() => { for (const m of made.splice(0)) m.cleanup(); });

  it('mengubah businesses.name pada berkas DB', () => {
    const t = makeFileDb(); made.push(t);
    t.db.close();
    setBusinessNameInFile(t.file, 'Kopi Senja');
    const db = openDatabase(t.file);
    expect(db.prepare('SELECT name FROM businesses').pluck().get()).toBe('Kopi Senja');
    db.close();
  });
  it('berkas belum ada: tidak melakukan apa-apa', () => {
    const t = makeFileDb(); made.push(t);
    const missing = join(t.dir, 'tidak-ada', 'kerabat_finance.db');
    setBusinessNameInFile(missing, 'X');
    expect(existsSync(missing)).toBe(false);
  });
});
```

Buat `tests/brands/brands-ipc.test.ts`:

```ts
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerBrands, type BrandsDeps } from '@main/ipc/brands.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { BrandRegistry } from '@main/services/brands/brand-registry';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'brands-ipc-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

function setup(opts: { locked?: boolean; dbName?: string } = {}) {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  const invoke = (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any>;
  let n = 0; const registry = new BrandRegistry(root, () => `id${++n}`);
  const calls = { relaunch: 0, names: [] as { file: string; name: string; isActive: boolean }[] };
  const deps: BrandsDeps = {
    currentName: () => opts.dbName,
    setBusinessName: (file, name, isActive) => { calls.names.push({ file, name, isActive }); },
    relaunch: () => { calls.relaunch += 1; }
  };
  const register = createRouter(registrar, opts.locked ? { isLocked: () => true, openPrefixes: ['auth:', 'system:', 'brands:list', 'brands:switch'] } : undefined);
  registerBrands(register, registry, deps);
  return { invoke, registry, calls };
}

describe('brands IPC', () => {
  it('list: brand aktif dan nama diselaraskan dari DB', async () => {
    const t = setup({ dbName: 'Toko Berkah' });
    const r = await t.invoke('brands:list');
    expect(r.data).toEqual([{ id: 'default', name: 'Toko Berkah', active: true, missing: false }]);
  });
  it('create: membuat, berpindah, dan memuat ulang', async () => {
    const t = setup();
    const r = await t.invoke('brands:create', { name: 'Kopi Senja' });
    expect(r).toEqual({ success: true, data: { id: 'id1' } });
    expect(t.registry.active().id).toBe('id1');
    expect(t.calls.relaunch).toBe(1);
  });
  it('create: nama kembar ditolak tanpa memuat ulang', async () => {
    const t = setup(); await t.invoke('brands:create', { name: 'Kopi Senja' }); t.calls.relaunch = 0;
    const r = await t.invoke('brands:create', { name: 'kopi senja' });
    expect(r.error.code).toBe('VALIDATION_ERROR'); expect(t.calls.relaunch).toBe(0);
  });
  it('switch: brand yang sama tidak memuat ulang, brand lain memuat ulang', async () => {
    const t = setup(); await t.invoke('brands:create', { name: 'Kopi Senja' }); t.calls.relaunch = 0;
    await t.invoke('brands:switch', { id: 'id1' });
    expect(t.calls.relaunch).toBe(0);
    await t.invoke('brands:switch', { id: 'default' });
    expect(t.registry.active().id).toBe('default'); expect(t.calls.relaunch).toBe(1);
  });
  it('rename: brand aktif dan tidak aktif meneruskan penanda isActive', async () => {
    const t = setup(); await t.invoke('brands:create', { name: 'Kopi Senja' }); // aktif = id1
    await t.invoke('brands:rename', { id: 'id1', name: 'Kopi Pagi' });
    await t.invoke('brands:rename', { id: 'default', name: 'Toko Lama' });
    expect(t.calls.names.map((x) => [x.name, x.isActive])).toEqual([['Kopi Pagi', true], ['Toko Lama', false]]);
    expect(t.registry.get('id1')?.name).toBe('Kopi Pagi');
  });
  it('delete: nama konfirmasi harus cocok, brand aktif ditolak', async () => {
    const t = setup(); await t.invoke('brands:create', { name: 'Kopi Senja' }); // aktif = id1
    expect((await t.invoke('brands:delete', { id: 'default', confirmName: 'salah' })).error.code).toBe('VALIDATION_ERROR');
    expect((await t.invoke('brands:delete', { id: 'id1', confirmName: 'Kopi Senja' })).error.code).toBe('VALIDATION_ERROR');
    expect((await t.invoke('brands:delete', { id: 'default', confirmName: 'usaha saya' })).success).toBe(true);
    expect(t.registry.list().map((b) => b.id)).toEqual(['id1']);
  });
  it('terkunci: list dan switch jalan, create/rename/delete ditolak', async () => {
    const t = setup({ locked: true });
    expect((await t.invoke('brands:list')).success).toBe(true);
    for (const [c, p] of [['brands:create', { name: 'X' }], ['brands:rename', { id: 'default', name: 'X' }], ['brands:delete', { id: 'default', confirmName: 'X' }]] as const)
      expect((await t.invoke(c, p)).error.code).toBe('AUTH_LOCKED');
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/brands`
Expected: FAIL, "Failed to resolve import ... brand-db" dan "... brands.ipc".

- [ ] **Step 3: Implementasi**

Buat `src/main/services/brands/brand-db.ts`:

```ts
import { existsSync } from 'node:fs';
import { openDatabase } from '@main/database/connection';

/** Mengubah nama usaha pada DB brand yang sedang tidak dipakai; berkas yang belum ada dilewati. */
export function setBusinessNameInFile(file: string, name: string): void {
  if (!existsSync(file)) return;
  const db = openDatabase(file);
  try { db.prepare('UPDATE businesses SET name = ?').run(name); } finally { db.close(); }
}
```

Buat `src/main/ipc/brands.ipc.ts`:

```ts
import { AppError } from '@shared/errors';
import type { BrandRegistry } from '../services/brands/brand-registry';
import type { Register } from './router';

export interface BrandsDeps {
  /** Nama usaha dari DB aktif; undefined bila usaha belum disiapkan. */
  currentName(): string | undefined;
  setBusinessName(file: string, name: string, isActive: boolean): void;
  relaunch(): void;
}

export function registerBrands(register: Register, registry: BrandRegistry, deps: BrandsDeps): void {
  register('brands:list', () => {
    const n = deps.currentName();
    if (n) registry.syncName(registry.active().id, n);
    return registry.list().map(({ id, name, active, missing }) => ({ id, name, active, missing }));
  });
  register('brands:switch', ({ id }) => {
    if (id === registry.active().id) return null;
    registry.switchTo(id); deps.relaunch(); return null;
  });
  register('brands:create', ({ name }) => {
    const b = registry.create(name);
    registry.switchTo(b.id); deps.relaunch();
    return { id: b.id };
  });
  register('brands:rename', ({ id, name }) => {
    const b = registry.rename(id, name);
    deps.setBusinessName(registry.dbFile(b), b.name, id === registry.active().id);
    return null;
  });
  register('brands:delete', ({ id, confirmName }) => {
    const b = registry.get(id);
    if (!b) throw new AppError('NOT_FOUND', 'Usaha tidak ditemukan', { id });
    if (confirmName.trim().toLowerCase() !== b.name.toLowerCase()) throw new AppError('VALIDATION_ERROR', 'Nama yang diketik tidak cocok');
    registry.remove(id);
    return null;
  });
}
```

- [ ] **Step 4: Pasang di `src/main/index.ts`**

Tambah impor (di dekat impor lain, urut alfabet):

```ts
import { registerBrands } from './ipc/brands.ipc';
import { BrandRegistry } from './services/brands/brand-registry';
import { setBusinessNameInFile } from './services/brands/brand-db';
```

Ganti baris `const holder = new DbHolder(join(app.getPath('userData'), 'kerabat_finance.db'));` dengan:

```ts
  const registry = new BrandRegistry(app.getPath('userData'));
  const brand = registry.active();
  const holder = new DbHolder(registry.dbFile(brand));
```

Ganti `const backupDir = join(app.getPath('userData'), 'backups');` dengan:

```ts
  const backupDir = registry.backupDir(brand);
```

Ganti `openPrefixes: ['auth:', 'system:']` dengan:

```ts
    openPrefixes: ['auth:', 'system:', 'brands:list', 'brands:switch']
```

Tepat setelah `registerSystem(register, db);` tambah:

```ts
  registerBrands(register, registry, {
    currentName: () => services.business.getHeader()?.name,
    setBusinessName: (file, name, isActive) => {
      if (!isActive) { setBusinessNameInFile(file, name); return; }
      const c = currentCtx(db);
      if (c) services.business.updateProfile(c, { name });
    },
    relaunch: () => { holder.close(); app.relaunch(); app.exit(0); }
  });
```

Jika `join` tidak lagi dipakai di `index.ts`, biarkan: `join` masih dipakai di `createWindow`.

- [ ] **Step 5: Jalankan uji dan typecheck**

Run: `npx vitest run tests/brands tests/auth tests/ipc`
Expected: PASS (termasuk `tests/auth/router-guard.test.ts`).
Run: `npm run typecheck`
Expected: tanpa galat tipe.

- [ ] **Step 6: Commit**

```bash
git add src/main/services/brands/brand-db.ts src/main/ipc/brands.ipc.ts src/main/index.ts tests/brands/brands-ipc.test.ts tests/brands/brand-db.test.ts
git commit -m "feat(brands): kanal IPC brands dan pemilihan DB dari registri"
```

---

### Task 3: Pemilih brand di sidebar, tambah usaha, dan onboarding

**Files:**
- Create: `src/renderer/src/components/brand/BrandSwitcher.tsx`
- Create: `src/renderer/src/components/brand/AddBrandModal.tsx`
- Modify: `src/renderer/src/components/layout/SidebarNavigation.tsx`
- Modify: `src/renderer/src/pages/OnboardingPage.tsx`
- Test: `tests/renderer/brand-switcher.test.tsx`, `tests/renderer/onboarding-brand-prefill.test.tsx`

**Interfaces:**
- Consumes: kanal `brands:list|switch|create` (Task 2) lewat `call`; `Modal`, `ConfirmDialog`, `useToast`, `useNav`, `useDataVersion`; `BrandView`, `DEFAULT_BRAND_NAME` dari `@shared/ipc/brands`.
- Produces: `BrandSwitcher({ collapsed, onNavigate? })` (mengembalikan `null` bila daftar brand kosong atau gagal dimuat); `AddBrandModal({ open, onClose })`.

- [ ] **Step 1: Tulis uji yang gagal**

Buat `tests/renderer/brand-switcher.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandSwitcher } from '@renderer/components/brand/BrandSwitcher';
import { useNav } from '@renderer/stores/nav';

const brands = [
  { id: 'a', name: 'Toko A', active: true, missing: false },
  { id: 'b', name: 'Toko B', active: false, missing: false },
  { id: 'c', name: 'Toko C', active: false, missing: true }
];
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async (channel: string) => ({ success: true, data: channel === 'brands:list' ? brands : null }));
  (window as any).api = { invoke };
  useNav.setState({ page: 'dashboard' });
});

describe('BrandSwitcher', () => {
  it('tidak tampil bila daftar brand tidak ada', async () => {
    (window as any).api = { invoke: vi.fn(async () => ({ success: true, data: { bukan: 'daftar' } })) };
    const { container } = render(<BrandSwitcher collapsed={false} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('menampilkan brand aktif dan membuka daftar', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    expect(await screen.findByRole('dialog', { name: 'Pilih usaha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Toko C Berkas tidak ditemukan' })).toBeDisabled();
  });

  it('memilih brand lain meminta konfirmasi lalu memanggil brands:switch', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Toko B' }));
    expect(await screen.findByText('Pindah ke Toko B?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pindah' }));
    expect(invoke).toHaveBeenCalledWith('brands:switch', { id: 'b' });
  });

  it('Tambah usaha memanggil brands:create dengan nama yang diketik', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tambah usaha' }));
    await userEvent.type(screen.getByLabelText('Nama usaha'), 'Toko Baru');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(invoke).toHaveBeenCalledWith('brands:create', { name: 'Toko Baru' });
  });

  it('Kelola usaha membuka halaman Pengaturan', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Kelola usaha' }));
    expect(useNav.getState().page).toBe('settings');
  });
});
```

Buat `tests/renderer/onboarding-brand-prefill.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { OnboardingPage } from '@renderer/pages/OnboardingPage';

const mock = (name: string) => { (window as any).api = { invoke: vi.fn(async (c: string) => ({ success: true, data: c === 'brands:list' ? [{ id: 'a', name, active: true, missing: false }] : null })) }; };

describe('Onboarding: isi awal nama dari brand aktif', () => {
  it('nama brand dari modal Tambah usaha mengisi kolom nama', async () => {
    mock('Kopi Senja');
    render(<OnboardingPage onDone={() => {}} />);
    await waitFor(() => expect(screen.getByLabelText('Nama usaha')).toHaveValue('Kopi Senja'));
  });
  it('nama bawaan "Usaha Saya" tidak diisikan', async () => {
    mock('Usaha Saya');
    render(<OnboardingPage onDone={() => {}} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByLabelText('Nama usaha')).toHaveValue('');
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/renderer/brand-switcher.test.tsx tests/renderer/onboarding-brand-prefill.test.tsx`
Expected: FAIL (komponen belum ada; kolom nama onboarding tidak terisi).

- [ ] **Step 3: Implementasi `AddBrandModal`**

Buat `src/renderer/src/components/brand/AddBrandModal.tsx`:

```tsx
import { useState, type FormEvent } from 'react';
import { Modal } from '@renderer/components/shared/Modal';
import { call } from '@renderer/lib/api';

export function AddBrandModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try { await call('brands:create', { name }); /* aplikasi dimuat ulang oleh main */ }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <Modal open={open} title="Tambah usaha" size="sm" onClose={busy ? () => undefined : onClose}>
      <form onSubmit={submit}>
        <label htmlFor="new-brand" className="mb-2 block text-[15px] font-semibold">Nama usaha</label>
        <input id="new-brand" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Contoh: Kopi Senja"
          className="mb-3 min-h-[44px] w-full rounded-md border border-line px-3 outline-none focus:border-fg" />
        {error && <p role="alert" className="mb-3 text-status-error-fg">{error}</p>}
        {busy && <p role="status" className="mb-3 text-fg-muted">Memuat ulang aplikasi…</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={busy} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg disabled:opacity-40">Batal</button>
          <button type="submit" disabled={!name.trim() || busy} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40">Simpan</button>
        </div>
      </form>
    </Modal>
  );
}
```

- [ ] **Step 4: Implementasi `BrandSwitcher`**

Buat `src/renderer/src/components/brand/BrandSwitcher.tsx`:

```tsx
import { useCallback, useEffect, useState } from 'react';
import { AddBrandModal } from '@renderer/components/brand/AddBrandModal';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { Modal } from '@renderer/components/shared/Modal';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';
import { useNav } from '@renderer/stores/nav';
import type { BrandView } from '@shared/ipc/brands';

export function BrandSwitcher({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const version = useDataVersion((s) => s.version);
  const setPage = useNav((s) => s.setPage);
  const [brands, setBrands] = useState<BrandView[]>([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState<BrandView | null>(null);

  const load = useCallback(() => {
    void call('brands:list').then((r) => setBrands(Array.isArray(r) ? r : [])).catch(() => setBrands([]));
  }, []);
  useEffect(load, [load, version]);

  const active = brands.find((b) => b.active);
  if (!active) return null;

  async function confirmSwitch() {
    if (!pending) return;
    try { await call('brands:switch', { id: pending.id }); /* aplikasi dimuat ulang oleh main */ }
    catch (e) { useToast.getState().show(`Gagal pindah usaha: ${(e as Error).message}`); setPending(null); }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Usaha aktif: ${active.name}. Ganti usaha`} title={`${active.name} (ganti usaha)`}
        className={`flex min-h-[44px] w-full items-center rounded-md text-left hover:text-side-on ${collapsed ? 'justify-center' : 'gap-3'}`}>
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-side-tile text-[17px] font-bold text-side-on">{active.name.trim().charAt(0).toUpperCase()}</span>
        {!collapsed && <span className="truncate text-[15px] font-semibold text-side-on">{active.name}</span>}
      </button>

      <Modal open={open} title="Pilih usaha" size="sm" onClose={() => setOpen(false)}>
        <ul className="space-y-2">
          {brands.map((b) => (
            <li key={b.id}>
              <button type="button" disabled={b.active || b.missing} aria-current={b.active ? 'true' : undefined}
                onClick={() => { setOpen(false); setPending(b); }}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-md border border-line px-3.5 text-left font-semibold hover:border-fg disabled:opacity-60 disabled:hover:border-line">
                <span className="truncate">{b.name}</span>
                {b.active && <span className="text-sm font-normal text-fg-muted">Aktif</span>}
                {b.missing && <span className="text-sm font-normal text-status-error-fg">Berkas tidak ditemukan</span>}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between gap-3">
          <button type="button" onClick={() => { setOpen(false); setPage('settings'); onNavigate?.(); }} className="min-h-[44px] rounded-md border border-line px-4 font-semibold hover:border-fg">Kelola usaha</button>
          <button type="button" onClick={() => { setOpen(false); setAdding(true); }} className="min-h-[44px] rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover">Tambah usaha</button>
        </div>
      </Modal>

      <ConfirmDialog open={!!pending} title={`Pindah ke ${pending?.name ?? ''}?`} message="Aplikasi dimuat ulang." confirmLabel="Pindah" onConfirm={() => void confirmSwitch()} onCancel={() => setPending(null)} />
      <AddBrandModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
```

Catatan uji: nama aksesibel tombol brand non-aktif yang hilang berbunyi "Toko C Berkas tidak ditemukan" (teks anak digabung), dan brand aktif "Toko A Aktif".

- [ ] **Step 5: Pasang di sidebar dan onboarding**

Di `src/renderer/src/components/layout/SidebarNavigation.tsx` tambah impor setelah impor `lucide-react`:

```tsx
import { BrandSwitcher } from '@renderer/components/brand/BrandSwitcher';
```

Sisipkan tepat sebelum `<nav aria-label="Navigasi utama"`:

```tsx
      <div className={`pb-3 ${collapsed ? 'px-1.5' : 'pl-5 pr-1'}`}>
        <BrandSwitcher collapsed={collapsed} onNavigate={drawer ? closeDrawer : undefined} />
      </div>
```

Di `src/renderer/src/pages/OnboardingPage.tsx` ubah baris 1 menjadi `import { useEffect, useMemo, useState } from 'react';`, tambah impor `import { DEFAULT_BRAND_NAME } from '@shared/ipc/brands';` (bersama impor lain), dan tepat setelah `const [name, setName] = useState('');` tambah:

```tsx
  useEffect(() => {
    void call('brands:list').then((r) => {
      const a = Array.isArray(r) ? r.find((b) => b.active) : undefined;
      if (a && a.name !== DEFAULT_BRAND_NAME) setName((cur) => cur || a.name);
    }).catch(() => undefined);
  }, []);
```

- [ ] **Step 6: Jalankan uji dan typecheck**

Run: `npx vitest run tests/renderer`
Expected: PASS, termasuk uji `app-shell`, `onboarding*` yang lama (daftar bukan array diabaikan).
Run: `npm run typecheck`
Expected: tanpa galat tipe.

- [ ] **Step 7: Commit**

```bash
git add src/renderer/src/components/brand src/renderer/src/components/layout/SidebarNavigation.tsx src/renderer/src/pages/OnboardingPage.tsx tests/renderer/brand-switcher.test.tsx tests/renderer/onboarding-brand-prefill.test.tsx
git commit -m "feat(brands): pemilih usaha di sidebar, tambah usaha, isi awal onboarding"
```

---

### Task 4: Kelola usaha, layar kunci, dan dokumentasi

**Files:**
- Create: `src/renderer/src/components/settings/BrandManager.tsx`
- Modify: `src/renderer/src/pages/SettingsPage.tsx`
- Modify: `src/renderer/src/pages/LockScreen.tsx`
- Modify: `docs/RELEASE_CHECKLIST.md`, `docs/superpowers/specs/2026-11-04-multi-brand-design.md`
- Test: `tests/renderer/brand-manager.test.tsx`, `tests/renderer/lock-brand.test.tsx`

**Interfaces:**
- Consumes: kanal `brands:list|rename|delete|switch` (Task 2), `Modal`, `useToast`, `useDataVersion`, `BrandView`.
- Produces: `BrandManager()` (mengembalikan `null` bila daftar brand kosong); `LockScreen` menampilkan pilihan "Ganti usaha" bila ada brand lain yang berkasnya ada.

- [ ] **Step 1: Tulis uji yang gagal**

Buat `tests/renderer/brand-manager.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandManager } from '@renderer/components/settings/BrandManager';

const brands = [
  { id: 'a', name: 'Toko A', active: true, missing: false },
  { id: 'b', name: 'Toko B', active: false, missing: false }
];
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async (channel: string) => ({ success: true, data: channel === 'brands:list' ? brands : null }));
  (window as any).api = { invoke };
});

describe('BrandManager', () => {
  it('daftar brand; Hapus nonaktif untuk brand aktif', async () => {
    render(<BrandManager />);
    expect(await screen.findByText('Toko B')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus Toko A' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hapus Toko B' })).toBeEnabled();
  });
  it('ganti nama memanggil brands:rename', async () => {
    render(<BrandManager />);
    await userEvent.click(await screen.findByRole('button', { name: 'Ganti nama Toko B' }));
    const input = screen.getByLabelText('Nama usaha');
    await userEvent.clear(input); await userEvent.type(input, 'Toko Baru');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('brands:rename', { id: 'b', name: 'Toko Baru' }));
  });
  it('hapus butuh mengetik nama usaha', async () => {
    render(<BrandManager />);
    await userEvent.click(await screen.findByRole('button', { name: 'Hapus Toko B' }));
    const confirm = screen.getByRole('button', { name: 'Hapus permanen' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Ketik nama usaha untuk menghapus'), 'Toko B');
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('brands:delete', { id: 'b', confirmName: 'Toko B' }));
  });
});
```

Buat `tests/renderer/lock-brand.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { LockScreen } from '@renderer/pages/LockScreen';

const mock = (brands: unknown) => {
  const invoke = vi.fn(async (c: string) => ({ success: true, data: c === 'brands:list' ? brands : null }));
  (window as any).api = { invoke }; return invoke;
};

describe('LockScreen: ganti usaha', () => {
  it('menampilkan pilihan brand lain dan memanggil brands:switch', async () => {
    const invoke = mock([
      { id: 'a', name: 'Toko A', active: true, missing: false },
      { id: 'b', name: 'Toko B', active: false, missing: false },
      { id: 'c', name: 'Toko C', active: false, missing: true }
    ]);
    render(<LockScreen onUnlocked={() => {}} />);
    const select = await screen.findByLabelText('Ganti usaha');
    expect(screen.queryByRole('option', { name: 'Toko C' })).toBeNull();
    await userEvent.selectOptions(select, 'b');
    expect(invoke).toHaveBeenCalledWith('brands:switch', { id: 'b' });
  });
  it('satu brand saja: tanpa pilihan', async () => {
    mock([{ id: 'a', name: 'Toko A', active: true, missing: false }]);
    render(<LockScreen onUnlocked={() => {}} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByLabelText('Ganti usaha')).toBeNull();
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/renderer/brand-manager.test.tsx tests/renderer/lock-brand.test.tsx`
Expected: FAIL (`BrandManager` belum ada; layar kunci tanpa pilihan).

- [ ] **Step 3: Implementasi `BrandManager`**

Buat `src/renderer/src/components/settings/BrandManager.tsx`:

```tsx
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@renderer/components/shared/Modal';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';
import type { BrandView } from '@shared/ipc/brands';

const btn = 'rounded-md border border-line px-3 py-1 text-sm font-semibold hover:border-fg disabled:opacity-40 disabled:hover:border-line';

export function BrandManager() {
  const version = useDataVersion((s) => s.version);
  const [brands, setBrands] = useState<BrandView[]>([]);
  const [renaming, setRenaming] = useState<BrandView | null>(null);
  const [deleting, setDeleting] = useState<BrandView | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    void call('brands:list').then((r) => setBrands(Array.isArray(r) ? r : [])).catch(() => setBrands([]));
  }, []);
  useEffect(load, [load, version]);

  if (brands.length === 0) return null;

  function close() { setRenaming(null); setDeleting(null); setText(''); setError(null); }

  async function rename(e: FormEvent) {
    e.preventDefault();
    if (!renaming) return;
    try {
      await call('brands:rename', { id: renaming.id, name: text });
      useDataVersion.getState().bump(); useToast.getState().show('Nama usaha diganti'); close(); load();
    } catch (err) { setError((err as Error).message); }
  }

  async function remove() {
    if (!deleting) return;
    try {
      await call('brands:delete', { id: deleting.id, confirmName: text });
      useToast.getState().show('Usaha dihapus'); close(); load();
    } catch (err) { setError((err as Error).message); }
  }

  return (
    <section aria-labelledby="brand-t" className="rounded-xl border border-line bg-surface shadow-card p-5">
      <h2 id="brand-t" className="mb-3 text-lg">Kelola Usaha</h2>
      <ul className="divide-y divide-line">
        {brands.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <b className="block truncate">{b.name}</b>
              <span className="text-sm text-fg-muted">{b.active ? 'Sedang dipakai' : b.missing ? 'Berkas tidak ditemukan' : 'Tersimpan'}</span>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" aria-label={`Ganti nama ${b.name}`} onClick={() => { setRenaming(b); setText(b.name); setError(null); }} className={btn}>Ganti nama</button>
              <button type="button" aria-label={`Hapus ${b.name}`} disabled={b.active} onClick={() => { setDeleting(b); setText(''); setError(null); }} className={btn}>Hapus</button>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={!!renaming} title="Ganti nama usaha" size="sm" onClose={close}>
        <form onSubmit={(e) => void rename(e)}>
          <label htmlFor="rename-brand" className="mb-2 block text-[15px] font-semibold">Nama usaha</label>
          <input id="rename-brand" autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={80}
            className="mb-3 min-h-[44px] w-full rounded-md border border-line px-3 outline-none focus:border-fg" />
          {error && <p role="alert" className="mb-3 text-status-error-fg">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={close} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg">Batal</button>
            <button type="submit" disabled={!text.trim()} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40">Simpan</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!deleting} title={`Hapus ${deleting?.name ?? ''}?`} size="sm" onClose={close}>
        <p className="mb-3 text-[15px] text-fg-subtle">Semua data usaha ini (transaksi, tagihan, cadangan) dihapus permanen dan tidak bisa dikembalikan.</p>
        <label htmlFor="del-brand" className="mb-2 block text-[15px] font-semibold">Ketik nama usaha untuk menghapus</label>
        <input id="del-brand" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off"
          className="mb-3 min-h-[44px] w-full rounded-md border border-line px-3 outline-none focus:border-fg" />
        {error && <p role="alert" className="mb-3 text-status-error-fg">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={close} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg">Batal</button>
          <button type="button" disabled={text.trim().toLowerCase() !== (deleting?.name ?? '').toLowerCase()} onClick={() => void remove()}
            className="min-h-[44px] rounded-md bg-status-error px-5 font-semibold text-on-primary disabled:opacity-40">Hapus permanen</button>
        </div>
      </Modal>
    </section>
  );
}
```

- [ ] **Step 4: Pasang di Pengaturan dan layar kunci**

Di `src/renderer/src/pages/SettingsPage.tsx` tambah impor (urut alfabet sebelum `DataResetCard`):

```tsx
import { BrandManager } from '@renderer/components/settings/BrandManager';
```

Ganti `<SecuritySettings />` di kolom kanan dengan:

```tsx
          <SecuritySettings />
          <BrandManager />
```

Di `src/renderer/src/pages/LockScreen.tsx` ubah baris 1 menjadi `import { useEffect, useState, type FormEvent } from 'react';`, tambah impor `import type { BrandView } from '@shared/ipc/brands';`, dan tambah state serta efek tepat setelah `const [busy, setBusy] = useState(false);`:

```tsx
  const [brands, setBrands] = useState<BrandView[]>([]);
  useEffect(() => {
    void call('brands:list').then((r) => setBrands(Array.isArray(r) ? r : [])).catch(() => setBrands([]));
  }, []);
  const others = brands.filter((b) => !b.active && !b.missing);
```

Sisipkan tepat sebelum `<p className="mt-5 text-center text-xs text-fg-muted">`:

```tsx
        {others.length > 0 && (
          <div className="mt-4">
            <label htmlFor="lock-brand" className="mb-1 block text-sm font-semibold">Ganti usaha</label>
            <select id="lock-brand" value="" onChange={(e) => { if (e.target.value) void call('brands:switch', { id: e.target.value }); }}
              className="min-h-[44px] w-full rounded-md border border-line bg-surface px-3 text-base outline-none focus:border-fg">
              <option value="">{brands.find((b) => b.active)?.name ?? 'Usaha saat ini'}</option>
              {others.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        )}
```

- [ ] **Step 5: Jalankan uji dan typecheck**

Run: `npx vitest run tests/renderer`
Expected: PASS, termasuk uji LockScreen/Settings yang lama.
Run: `npm run typecheck`
Expected: tanpa galat tipe.

- [ ] **Step 6: Dokumentasi**

Di `docs/RELEASE_CHECKLIST.md`, tambah satu baris tepat di bawah baris "Kunci aplikasi":

```
| ☐ | Banyak usaha | Sidebar → pilih usaha → Tambah usaha "Kopi Senja" → selesaikan onboarding, catat satu transaksi; pindah kembali ke usaha pertama; Pengaturan → Kelola usaha → ganti nama dan hapus "Kopi Senja" | Aplikasi memuat ulang tiap pindah; saldo dan transaksi tiap usaha terpisah; nama baru tampil di sidebar; hapus menolak nama yang salah dan menghapus semua data usaha itu; layar kunci menampilkan pilihan Ganti usaha bila PIN aktif | |
```

Di spesifikasi, tambah bagian di akhir:

```
## Perubahan saat implementasi

- `BrandRegistry` memakai `node:fs` asli (diuji dengan folder sementara), bukan `fs` yang disuntik.
- Pemilih brand berupa modal (bukan dropdown) karena sidebar dan tabel memotong elemen yang meluber.
- Nama brand aktif diselaraskan dari `businesses.name` saat `brands:list`; rename brand aktif memperbarui profil usaha lewat `BusinessService`, rename brand tidak aktif lewat `setBusinessNameInFile`.
- Nama dari modal "Tambah usaha" mengisi awal kolom nama onboarding; DB brand baru dibuat saat pertama dibuka dan disiapkan oleh onboarding yang sudah ada.
```

- [ ] **Step 7: Verifikasi manual di aplikasi**

Run: `npm run dev`
Ikuti baris "Banyak usaha" di checklist: buat usaha kedua, selesaikan onboarding, catat transaksi, pindah bolak-balik dan pastikan data terpisah, ganti nama, hapus (nama salah ditolak), dan (bila PIN aktif) pilih usaha dari layar kunci. Catat hasilnya; perbaiki bila ada yang menyimpang.

- [ ] **Step 8: Commit**

```bash
git add src/renderer/src/components/settings/BrandManager.tsx src/renderer/src/pages/SettingsPage.tsx src/renderer/src/pages/LockScreen.tsx tests/renderer/brand-manager.test.tsx tests/renderer/lock-brand.test.tsx docs/RELEASE_CHECKLIST.md docs/superpowers/specs/2026-11-04-multi-brand-design.md
git commit -m "feat(brands): kelola usaha, ganti usaha dari layar kunci, dokumentasi"
```

---

## Self-Review

- **Cakupan spesifikasi:** registri `brands.json` dan bootstrap (Task 1); brand baru, folder dan cadangan sendiri (Task 1); `index.ts` memilih DB/cadangan dari registri, `relaunch` (Task 2); IPC list/switch terbuka saat terkunci dan create/rename/delete tertutup (Task 2); pemilih sidebar, konfirmasi pindah, modal tambah (Task 3); kelola usaha dengan rename dan hapus bertipe nama, hapus aktif nonaktif (Task 4); layar kunci "Ganti usaha" (Task 4); kasus tepi: nama kembar, folder hilang, `brands.json` rusak, satu brand (Task 1/3/4); pengujian sesuai butir spesifikasi, kecuali e2e: tidak ada e2e karena `relaunch` menutup aplikasi; digantikan verifikasi manual Task 4 Step 7 dan baris checklist.
- **Pemindaian placeholder:** tidak ada TBD/TODO; setiap langkah kode memuat kode lengkap.
- **Konsistensi tipe:** `BrandView` (`id,name,active,missing`) sama di skema, IPC, dan komponen; `BrandsDeps.setBusinessName(file, name, isActive)` sama di IPC, uji, dan `index.ts`; `BrandRegistry.get/list/dbFile/backupDir/create/rename/syncName/switchTo/remove` konsisten di Task 1 dan Task 2; `DEFAULT_BRAND_NAME` didefinisikan di `src/shared/ipc/brands.ts` dan dipakai registri serta onboarding.
- **Risiko merge:** cabang ini dibuat dari `main`, sedangkan cabang `feat/cetak-invoice` juga mengubah `src/main/index.ts` (impor dan argumen `registerBilling`) dan `docs/RELEASE_CHECKLIST.md`; bila keduanya digabung akan ada konflik kecil yang mudah diselesaikan.
