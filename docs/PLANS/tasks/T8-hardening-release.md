# T8 — Keamanan, Cadangan Data & Rilis Windows

Konteks wajib: INDEX bagian 1–5. Tes di `tests/backup/`, `tests/auth/`, `tests/reliability/`. Untuk T8.4 baca `docs/SECURITY.md` (139 baris) **satu kali**; untuk T8.1–T8.3 baca `docs/BACKUP_AND_RECOVERY.md` (125 baris) **satu kali**. Dokumen lain tidak perlu dibuka.

Tes backup/crash memakai database **berkas** sementara (bukan `:memory:`): helper `tests/helpers/file-db.ts`:

```ts
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '@main/database/connection';
import { runMigrations } from '@main/database/migrator';
import { BusinessService } from '@main/services/business.service';

export function makeFileDb() {
  const dir = mkdtempSync(join(tmpdir(), 'kerabat-test-'));
  const file = join(dir, 'kerabat_finance.db');
  const db = openDatabase(file); runMigrations(db);
  const ctx = new BusinessService(db).setup({ name: 'Toko Uji', businessType: 'RETAIL' });
  return { dir, file, db, ctx, cleanup: () => { try { db.close(); } catch { /* sudah tertutup */ } rmSync(dir, { recursive: true, force: true }); } };
}
```

---

## T8.1 `BackupService.create` 🔴

**Butuh:** T1.2 (dapat berjalan paralel dengan fase 3–7; butuh `BusinessService` dari T1.4 untuk tes)

**Files:**
- Create: `src/main/services/backup.service.ts`, `tests/helpers/file-db.ts`
- Test: `tests/backup/backup.test.ts`

**Interfaces — Produces:**

```ts
export interface BackupResult { id: string; filePath: string; fileSize: number; checksum: string }   // checksum = SHA-256 hex
export interface BackupRow { id: string; filePath: string; fileSize: number; type: 'MANUAL' | 'AUTOMATIC'; status: 'SUCCESS' | 'FAILED'; checksum: string | null; createdAt: string }
export class BackupService {
  constructor(db: Database.Database, backupDir: string)
  create(ctx: Ctx, type: 'MANUAL' | 'AUTOMATIC', stamp: string): Promise<BackupResult>   // stamp 'YYYYMMDD_HHmmss' disuntik pemanggil
  list(): BackupRow[]                                                                  // terbaru dahulu
}
```

Alur `create`: buat folder bila belum ada → `await db.backup(<dir>/kerabat_finance_<stamp>.db)` (SQLite Online Backup API, tidak mengunci pembaca) → buka salinan `readonly` dan jalankan `PRAGMA integrity_check` (harus `ok`) → hitung SHA-256 berkas → INSERT `backup_history` (`SUCCESS`, `checksum`) → `writeAudit('BACKUP','BACKUP')`. Kegagalan di langkah mana pun: hapus berkas parsial, INSERT baris `FAILED`, lempar `AppError('BACKUP_INVALID', …)`.

- [ ] **Step 1: Tes `tests/backup/backup.test.ts`**

```ts
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { BackupService } from '@main/services/backup.service';
import { makeFileDb } from '../helpers/file-db';

const cleanups: (() => void)[] = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });
function setup() { const f = makeFileDb(); cleanups.push(f.cleanup); return { ...f, svc: new BackupService(f.db, join(f.dir, 'backups')) }; }

describe('BackupService.create', () => {
  it('membuat salinan valid dengan checksum SHA-256 yang cocok', async () => {
    const { ctx, svc } = setup();
    const r = await svc.create(ctx, 'MANUAL', '20260104_103000');
    expect(r.filePath.endsWith('kerabat_finance_20260104_103000.db')).toBe(true);
    expect(existsSync(r.filePath)).toBe(true);
    expect(r.fileSize).toBeGreaterThan(0);
    expect(r.checksum).toBe(createHash('sha256').update(readFileSync(r.filePath)).digest('hex'));
    const copy = new Database(r.filePath, { readonly: true });
    expect(copy.prepare('SELECT name FROM businesses').pluck().get()).toBe('Toko Uji');
    copy.close();
  });
  it('mencatat riwayat dan list terbaru dahulu', async () => {
    const { ctx, svc } = setup();
    await svc.create(ctx, 'MANUAL', '20260104_100000'); await svc.create(ctx, 'AUTOMATIC', '20260105_100000');
    const rows = svc.list();
    expect(rows.map((r) => r.type)).toEqual(['AUTOMATIC', 'MANUAL']);
    expect(rows.every((r) => r.status === 'SUCCESS')).toBe(true);
  });
  it('data yang ditulis setelah backup tidak ada di salinan', async () => {
    const { db, ctx, svc } = setup();
    const r = await svc.create(ctx, 'MANUAL', '20260104_100000');
    db.prepare("UPDATE businesses SET name = 'Berubah' WHERE id = ?").run(ctx.businessId);
    const copy = new Database(r.filePath, { readonly: true });
    expect(copy.prepare('SELECT name FROM businesses').pluck().get()).toBe('Toko Uji');
    copy.close();
  });
  it('folder tujuan tidak bisa dibuat: BACKUP_INVALID, baris FAILED, tidak ada berkas', async () => {
    const { dir, db, ctx } = setup();
    const blocker = join(dir, 'blocker'); writeFileSync(blocker, 'x');
    const bad = new BackupService(db, join(blocker, 'sub'));      // 'blocker' adalah berkas, bukan folder
    await expect(bad.create(ctx, 'MANUAL', '20260104_100000')).rejects.toMatchObject({ code: 'BACKUP_INVALID' });
    expect(db.prepare("SELECT status FROM backup_history").pluck().all()).toEqual(['FAILED']);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** (`mkdirSync(dir, { recursive: true })`, `createHash('sha256')`, `new Database(path, { readonly: true, fileMustExist: true })`). Baris `FAILED` ditulis ke DB **hidup**, bukan ke salinan.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(backup): BackupService dengan SQLite backup API dan checksum"`

**Verify:** `npx vitest run tests/backup/backup.test.ts`. **Impacts:** —

---

## T8.2 Verifikasi + pemulihan 🔴

**Butuh:** T8.1

**Files:**
- Create: `src/main/database/holder.ts`, `src/main/services/restore.service.ts`
- Test: `tests/backup/restore.test.ts`

**Interfaces — Produces:**

```ts
// holder.ts — memegang koneksi tunggal agar bisa ditutup/dibuka ulang saat pemulihan
export class DbHolder { constructor(file: string); readonly file: string; get db(): Database.Database; close(): void; reopen(): Database.Database }
// restore.service.ts
export interface VerifyResult { ok: boolean; problems: string[]; businessName: string | null; schemaVersion: number }
export function verifyBackup(file: string, appMaxVersion: number): VerifyResult;
export class RestoreService {
  constructor(holder: DbHolder, backupDir: string, appMaxVersion: number)
  restore(ctx: Ctx, file: string, stamp: string): Promise<{ safetyBackupPath: string }>   // BACKUP_INVALID bila verifikasi gagal; DB hidup tidak berubah
}
```

Kode masalah pada `VerifyResult.problems`: `NOT_SQLITE` (header 16 byte bukan `SQLite format 3\0`), `OPEN_FAILED`, `INTEGRITY` (`PRAGMA integrity_check` ≠ `ok`), `FOREIGN_KEYS` (`PRAGMA foreign_key_check` tidak kosong), `NO_MIGRATIONS` (tabel `schema_migrations` tidak ada), `NEWER_SCHEMA` (versi tertinggi > `appMaxVersion`), `TRIAL_BALANCE` (`SUM(debit) ≠ SUM(credit)` pada jurnal berstatus `POSTED`/`REVERSED`). Verifikasi membuka berkas **readonly**, tidak pernah menulis.

Alur `restore`: `verifyBackup` (gagal → `BACKUP_INVALID` dengan `details.problems`) → buat **cadangan pengaman** DB hidup (`BackupService.create(ctx, 'AUTOMATIC', stamp)`) → `holder.close()` → salin berkas ke `holder.file` (hapus `-wal`/`-shm` lama) → `holder.reopen()` → `runMigrations` pada hasil pemulihan (cadangan lama dari versi aplikasi lebih lama). Pemanggil (IPC, T8.3) kemudian memanggil `app.relaunch(); app.exit(0)` agar seluruh service memakai koneksi baru.

- [ ] **Step 1: Tes `tests/backup/restore.test.ts`**

```ts
import { copyFileSync, readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { BackupService } from '@main/services/backup.service';
import { DbHolder } from '@main/database/holder';
import { RestoreService, verifyBackup } from '@main/services/restore.service';
import { listMigrations } from '@main/database/migrator';
import { makeFileDb } from '../helpers/file-db';

const cleanups: (() => void)[] = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });
const MAX = listMigrations().at(-1)!.version;

async function backed() {
  const f = makeFileDb(); cleanups.push(f.cleanup);
  const backup = await new BackupService(f.db, join(f.dir, 'backups')).create(f.ctx, 'MANUAL', '20260104_100000');
  return { ...f, backup };
}

describe('verifyBackup', () => {
  it('cadangan sah lolos', async () => {
    const { backup } = await backed();
    expect(verifyBackup(backup.filePath, MAX)).toMatchObject({ ok: true, problems: [], businessName: 'Toko Uji' });
  });
  it('bukan berkas SQLite', async () => {
    const { dir } = await backed(); const p = join(dir, 'palsu.db'); writeFileSync(p, 'bukan database');
    expect(verifyBackup(p, MAX).problems).toContain('NOT_SQLITE');
  });
  it('berkas terpotong ditolak', async () => {
    const { backup, dir } = await backed(); const p = join(dir, 'potong.db'); copyFileSync(backup.filePath, p);
    truncateSync(p, Math.floor(readFileSync(p).length / 2));
    expect(verifyBackup(p, MAX).ok).toBe(false);
  });
  it('jurnal tidak seimbang terdeteksi TRIAL_BALANCE', async () => {
    const { backup, dir, ctx } = await backed(); const p = join(dir, 'timpang.db'); copyFileSync(backup.filePath, p);
    const w = new Database(p);
    const acc = w.prepare("SELECT id FROM accounts WHERE code='1102'").pluck().get() as string;
    w.prepare("INSERT INTO journal_entries (id, business_id, journal_number, journal_date, description, source_module) VALUES ('jt', ?, 'JRN-X-1', '2026-01-01', 'x', 'MANUAL')").run(ctx.businessId);
    w.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('lt','jt',?,100,0)").run(acc);
    w.close();
    expect(verifyBackup(p, MAX).problems).toContain('TRIAL_BALANCE');
  });
  it('skema lebih baru dari aplikasi ditolak NEWER_SCHEMA', async () => {
    const { backup, dir } = await backed(); const p = join(dir, 'baru.db'); copyFileSync(backup.filePath, p);
    const w = new Database(p); w.prepare("INSERT INTO schema_migrations (version, name) VALUES (?, 'masa-depan')").run(MAX + 1); w.close();
    expect(verifyBackup(p, MAX).problems).toContain('NEWER_SCHEMA');
  });
});

describe('RestoreService.restore', () => {
  it('memulihkan keadaan cadangan dan menyimpan cadangan pengaman', async () => {
    const f = makeFileDb(); cleanups.push(f.cleanup);
    const bs = new BackupService(f.db, join(f.dir, 'backups'));
    const backup = await bs.create(f.ctx, 'MANUAL', '20260104_100000');
    f.db.prepare("UPDATE businesses SET name = 'Setelah Backup' WHERE id = ?").run(f.ctx.businessId);
    f.db.close();
    const holder = new DbHolder(f.file); holder.reopen();
    const res = await new RestoreService(holder, join(f.dir, 'backups'), MAX).restore(f.ctx, backup.filePath, '20260104_110000');
    expect(holder.db.prepare('SELECT name FROM businesses').pluck().get()).toBe('Toko Uji');
    const safety = new Database(res.safetyBackupPath, { readonly: true });
    expect(safety.prepare('SELECT name FROM businesses').pluck().get()).toBe('Setelah Backup');
    safety.close(); holder.close();
  });
  it('berkas tidak valid: BACKUP_INVALID dan DB hidup tidak berubah', async () => {
    const f = makeFileDb(); cleanups.push(f.cleanup); f.db.close();
    const bad = join(f.dir, 'rusak.db'); writeFileSync(bad, 'rusak');
    const holder = new DbHolder(f.file); holder.reopen();
    await expect(new RestoreService(holder, join(f.dir, 'backups'), MAX).restore(f.ctx, bad, '20260104_110000')).rejects.toMatchObject({ code: 'BACKUP_INVALID' });
    expect(holder.db.prepare('SELECT name FROM businesses').pluck().get()).toBe('Toko Uji');
    holder.close();
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** Cadangan pengaman tidak boleh gagal diam-diam: bila `create` melempar, pemulihan dibatalkan sebelum `holder.close()`.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(backup): verifikasi integritas dan pemulihan aman"`

**Verify:** `npx vitest run tests/backup/restore.test.ts`. **Impacts:** `tests/backup/backup.test.ts` hanya bila `BackupService` ikut berubah.

---

## T8.3 Cadangan otomatis, retensi, IPC & halaman Cadangan Data 🟡

**Butuh:** T8.1, T8.2

**Files:**
- Create: `src/main/services/settings.service.ts`, `src/main/services/auto-backup.service.ts`
- Create: `src/shared/ipc/backup.ts`, `src/main/ipc/backup.ipc.ts`
- Modify: `src/shared/ipc/index.ts` (`...backupApi`), `src/main/services/container.ts` (`settings`, `backup`, `autoBackup`), `src/main/index.ts` (holder, before-quit, harian)
- Create: `src/renderer/src/pages/BackupPage.tsx`, `src/renderer/src/lib/backup-copy.ts`
- Modify: `src/renderer/src/App.tsx` (halaman `backup`), `components/layout/Sidebar.tsx` (status "Data aman" hidup)
- Test: `tests/backup/auto-backup.test.ts`, `tests/backup/ipc.test.ts`, `tests/renderer/backup-copy.test.ts`

**Interfaces — Produces:**

```ts
export class SettingsService { constructor(db: Database.Database); get(ctx: Ctx, key: string, fallback: string): string; set(ctx: Ctx, key: string, value: string): void }   // tabel app_settings, upsert
export class AutoBackupService {
  constructor(settings: SettingsService, backup: BackupService)
  runIfDue(ctx: Ctx, today: IsoDate, stamp: string): Promise<'SKIPPED' | BackupResult>
  prune(ctx: Ctx): number    // hapus berkas + baris AUTOMATIC lama di luar `backup.retention` terbaru; MANUAL tidak pernah dihapus; mengembalikan jumlah terhapus
}
// lib/backup-copy.ts
export function backupStatus(lastSuccessAt: string | null, now: Date): { tone: 'ok' | 'warn' | 'none'; text: string };
// null → { none, 'Belum pernah dicadangkan' }; < 24 jam → { ok, 'Dicadangkan hari ini, HH.mm' }/kemarin; > 7 hari → { warn, 'Sudah N hari belum dicadangkan' }
```

Kunci pengaturan (`app_settings`): `backup.auto.enabled` (bawaan `'1'`), `backup.auto.lastRunDate`, `backup.retention` (bawaan `'14'`). `runIfDue`: bila `enabled !== '1'` atau `lastRunDate === today` → `'SKIPPED'`; selain itu `backup.create(ctx, 'AUTOMATIC', stamp)`, set `lastRunDate`, panggil `prune`.

Kanal (`backupApi`): `backup:create` (`MANUAL`), `backup:list`, `backup:getSettings`, `backup:setSettings`, `backup:verify` (`{ filePath }` → `VerifyResult`), `backup:restore` (`{ filePath }`; berkas dipilih lewat dialog `showOpenDialog` yang disuntik; sukses → `app.relaunch()` + `app.exit(0)` lewat dependensi yang disuntik agar dapat diuji). `main/index.ts`: panggil `autoBackup.runIfDue` saat aplikasi siap dan lewat `before-quit` (tahan keluar satu kali dengan flag sampai selesai, batas waktu 10 detik).

Halaman **Cadangan Data** (bahasa owner): kartu status (`backupStatus`), tombol **Cadangkan sekarang**, saklar **Cadangkan otomatis setiap hari**, daftar cadangan terakhir (tanggal, ukuran, jenis, status), tombol **Pulihkan dari berkas…** dengan `ConfirmDialog` yang menjelaskan: "Data saat ini akan diganti. Salinan pengaman dibuat otomatis sebelumnya. Aplikasi akan dimulai ulang."

- [ ] **Step 1: Tes `tests/backup/auto-backup.test.ts`** (database berkas; jam disuntik lewat argumen): (a) `runIfDue(…, '2026-01-04', …)` pertama kali membuat cadangan `AUTOMATIC` dan memanggil kedua kali pada hari yang sama → `'SKIPPED'`; hari berikutnya membuat lagi; (b) `backup.auto.enabled = '0'` → selalu `'SKIPPED'`; (c) retensi `'3'`: setelah 5 hari berturut-turut hanya 3 berkas/baris `AUTOMATIC` terbaru tersisa, sedangkan satu cadangan `MANUAL` lama tetap ada; (d) `SettingsService.get` mengembalikan `fallback` bila belum diset, `set` dua kali menimpa.
- [ ] **Step 2: Tes `tests/backup/ipc.test.ts`** (pola `fakeRegistrar`; dialog dan `relaunch` berupa fungsi tiruan): `backup:create` → berkas ada dan `backup:list` memuatnya; `backup:restore` dengan berkas sah memanggil `relaunch` tepat sekali; dengan berkas rusak → `BACKUP_INVALID` dan `relaunch` tidak dipanggil.
- [ ] **Step 3: Tes `tests/renderer/backup-copy.test.ts`** — `backupStatus(null, now)` → `{ tone:'none', text:'Belum pernah dicadangkan' }`; 3 jam lalu (hari yang sama, 10.15) → `{ ok, 'Dicadangkan hari ini, 10.15' }`; kemarin 19.30 → `{ ok, 'Dicadangkan kemarin, 19.30' }`; 10 hari lalu → `{ warn, 'Sudah 10 hari belum dicadangkan' }`.
- [ ] **Step 4: Jalankan, gagal.** **Step 5: Implementasi.** **Step 6: Jalankan** — PASS.
- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat(backup): cadangan otomatis, ipc, halaman cadangan data"`

**Verify:** `npx vitest run tests/backup/auto-backup.test.ts tests/backup/ipc.test.ts tests/renderer/backup-copy.test.ts`. **Impacts:** `tests/ipc/router.test.ts` dan `tests/renderer/app-shell.test.tsx` (karena `index.ts` kanal dan `App.tsx` berubah) — jalankan sekali.

---

## T8.4 Kunci aplikasi (PIN / kata sandi) 🟡

**Butuh:** T1.5 (tes memakai `makeBusiness` dari T1.4)

**Files:**
- Create: `src/main/services/auth.service.ts`, `src/shared/ipc/auth.ts`, `src/main/ipc/auth.ipc.ts`
- Modify: `src/main/ipc/router.ts` (opsi penjaga kunci), `src/shared/ipc/index.ts` (`...authApi`), `src/main/services/container.ts` (`auth`), `src/main/index.ts`
- Create: `src/renderer/src/pages/LockScreen.tsx`
- Modify: `src/renderer/src/AppGate.tsx` (tampilkan `LockScreen` bila `auth:status.locked`), `components/layout/Sidebar.tsx` (tombol **Kunci aplikasi**)
- Test: `tests/auth/auth.test.ts`, `tests/auth/router-guard.test.ts`

**Interfaces — Produces:**

```ts
export class AuthService {
  constructor(db: Database.Database)
  isEnabled(ctx: Ctx): boolean                                              // password_hash pemilik tidak NULL
  setPin(ctx: Ctx, newPin: string, currentPin?: string): void              // 4–32 karakter, selain itu VALIDATION_ERROR; bila sudah aktif wajib currentPin benar (AUTH_FAILED)
  verify(ctx: Ctx, pin: string, nowMs: number): void                       // AUTH_FAILED / AUTH_LOCKED
  disable(ctx: Ctx, currentPin: string, nowMs: number): void
}
// hash: `scrypt$N=16384,r=8,p=1$<saltHex>$<hashHex>`  (crypto.scryptSync(pin, salt, 32), salt 16 byte acak, banding timingSafeEqual)
// router.ts
export function createRouter(registrar: Registrar, guard?: { isLocked(): boolean; openPrefixes: string[] }): Register;
// bila guard.isLocked() dan channel tidak diawali salah satu openPrefixes (['auth:', 'system:']) → { success:false, error:{ code:'AUTH_LOCKED', message:'Aplikasi terkunci' } }
```

Aturan: 5 kegagalan beruntun → `AUTH_LOCKED` selama 30 detik (hitungan di memori, berdasarkan `nowMs` yang disuntik) walau PIN benar; berhasil mereset hitungan. Sesi: `auth.ipc` menyimpan `unlocked: boolean` di main (bukan di renderer): `auth:verify` sukses → `true`; `auth:lock` → `false`; saat aplikasi mulai dan PIN aktif → `false`. Kanal: `auth:status` (`{ enabled, locked }`), `auth:verify`, `auth:lock`, `auth:setPin`, `auth:disable`. PIN/kata sandi tidak pernah dicatat ke log, audit, atau pesan galat.

- [ ] **Step 1: Tes `tests/auth/auth.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { AuthService } from '@main/services/auth.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() { const db = createTestDb(); const { ctx } = makeBusiness(db); return { db, ctx, svc: new AuthService(db) }; }
const T = 1_000_000;

describe('AuthService', () => {
  it('bawaan nonaktif; setPin menyimpan hash scrypt, bukan teks asli', () => {
    const { db, ctx, svc } = setup();
    expect(svc.isEnabled(ctx)).toBe(false);
    svc.setPin(ctx, '123456');
    expect(svc.isEnabled(ctx)).toBe(true);
    const hash = db.prepare('SELECT password_hash FROM users WHERE id = ?').pluck().get(ctx.userId) as string;
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(hash).not.toContain('123456');
  });
  it('verify benar lolos; salah AUTH_FAILED', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    expect(() => svc.verify(ctx, '123456', T)).not.toThrow();
    expectCode(() => svc.verify(ctx, '000000', T), 'AUTH_FAILED');
  });
  it('lima salah beruntun mengunci 30 detik walau PIN benar; pulih setelahnya', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    for (let i = 0; i < 5; i++) expectCode(() => svc.verify(ctx, 'salah!', T + i), 'AUTH_FAILED');
    expectCode(() => svc.verify(ctx, '123456', T + 10_000), 'AUTH_LOCKED');
    expect(() => svc.verify(ctx, '123456', T + 31_000)).not.toThrow();
  });
  it('keberhasilan mereset hitungan gagal', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    for (let i = 0; i < 4; i++) expectCode(() => svc.verify(ctx, 'salah!', T), 'AUTH_FAILED');
    svc.verify(ctx, '123456', T);
    for (let i = 0; i < 4; i++) expectCode(() => svc.verify(ctx, 'salah!', T), 'AUTH_FAILED');
    expect(() => svc.verify(ctx, '123456', T)).not.toThrow();
  });
  it('mengganti PIN wajib PIN lama; PIN terlalu pendek ditolak', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    expectCode(() => svc.setPin(ctx, '654321'), 'AUTH_FAILED');
    expectCode(() => svc.setPin(ctx, '654321', 'salah!'), 'AUTH_FAILED');
    svc.setPin(ctx, '654321', '123456'); expect(() => svc.verify(ctx, '654321', T)).not.toThrow();
    expectCode(() => svc.setPin(ctx, '12', '654321'), 'VALIDATION_ERROR');
  });
  it('disable wajib PIN benar lalu menonaktifkan', () => {
    const { ctx, svc } = setup(); svc.setPin(ctx, '123456');
    expectCode(() => svc.disable(ctx, 'salah!', T), 'AUTH_FAILED');
    svc.disable(ctx, '123456', T); expect(svc.isEnabled(ctx)).toBe(false);
  });
});
```

- [ ] **Step 2: Tes penjaga `tests/auth/router-guard.test.ts`** — dengan `fakeRegistrar` (salin dari `tests/ipc/router.test.ts`): `createRouter(registrar, { isLocked: () => true, openPrefixes: ['auth:', 'system:'] })`; kanal `system:getSchemaVersion` tetap sukses, sedangkan kanal non-`auth:`/`system:` (daftarkan satu kanal contoh lewat `registerCash`) mengembalikan `error.code === 'AUTH_LOCKED'` **tanpa** memanggil handler; dengan `isLocked: () => false` semua berjalan.
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi** (`scryptSync`, `randomBytes(16)`, `timingSafeEqual`; penjaga dievaluasi **sebelum** `zod.parse`). **Step 5: Jalankan** — PASS.
- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat(auth): kunci aplikasi PIN dengan scrypt dan penjaga ipc"`

**Verify:** `npx vitest run tests/auth/auth.test.ts tests/auth/router-guard.test.ts`. **Impacts:** `tests/ipc/router.test.ts` (karena `router.ts` berubah) dan tes IPC fase lain yang memakai `createRouter(registrar)` tanpa penjaga (parameter opsional, jalankan `tests/ipc/router.test.ts` saja).

---

## T8.5 Uji ketahanan crash (INV-9) 🔴

**Butuh:** T2.6

**Files:**
- Create: `tests/reliability/crash-child.ts`, `tests/reliability/crash.test.ts`

Membuktikan PRD §7 butir 9: proses dimatikan mendadak di tengah transaksi tidak merusak berkas dan tidak menyisakan data setengah jalan.

- [ ] **Step 1: `tests/reliability/crash-child.ts`** (dijalankan dengan `node --import tsx`; hanya memakai modul tanpa `import.meta.glob`)

```ts
import { openDatabase } from '@main/database/connection';
import { AccountingEngine } from '@main/services/accounting/engine.service';

const [file, businessId] = process.argv.slice(2);
const db = openDatabase(file);
const id = (code: string) => db.prepare('SELECT id FROM accounts WHERE business_id = ? AND code = ?').pluck().get(businessId, code) as string;
const kas = id('1102'); const jual = id('4101');
const engine = new AccountingEngine(db);
const post = (i: number) => engine.post({ businessId, date: '2026-01-10', description: `crash ${i}`, sourceModule: 'MANUAL' },
  [{ accountId: kas, debit: 1000 + i, credit: 0 }, { accountId: jual, debit: 0, credit: 1000 + i }]);

for (let i = 0; i < 10; i++) post(i);              // 10 jurnal ter-commit
db.exec('BEGIN IMMEDIATE');                        // transaksi besar yang tidak pernah di-commit
for (let i = 10; i < 510; i++) post(i);
process.kill(process.pid, 'SIGKILL');              // mati mendadak sebelum COMMIT
```

- [ ] **Step 2: `tests/reliability/crash.test.ts`**

```ts
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { makeFileDb } from '../helpers/file-db';

const cleanups: (() => void)[] = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });

describe('INV-9 ketahanan terhadap proses mati mendadak', () => {
  it('hanya 10 jurnal ter-commit yang bertahan, berkas utuh, neraca saldo seimbang', () => {
    const f = makeFileDb(); cleanups.push(f.cleanup);
    f.db.close();
    const r = spawnSync(process.execPath, ['--import', 'tsx', join('tests', 'reliability', 'crash-child.ts'), f.file, f.ctx.businessId], { encoding: 'utf8', timeout: 60_000 });
    expect(r.status === 0).toBe(false);                       // anak mati karena SIGKILL, bukan selesai normal
    const db = new Database(f.file);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(10);
    expect(db.prepare('SELECT COUNT(*) FROM journal_lines').pluck().get()).toBe(20);
    expect(new LedgerService(db).getTrialBalance(f.ctx, '2026-12-31').balanced).toBe(true);
    db.close();
  });
});
```

- [ ] **Step 3: Jalankan** `node scripts/ensure-abi.mjs node` lalu `npx vitest run tests/reliability/crash.test.ts` → PASS. Bila `tsx` tidak menemukan alias `@main/*`, pastikan `tsconfig.json` memuat `paths` (T1.1) — jangan mengubah child agar memakai path relatif panjang.
- [ ] **Step 4: Commit** — `git add -A && git commit -m "test(reliability): INV-9 proses mati mendadak"`

**Verify:** `npx vitest run tests/reliability/crash.test.ts`. **Impacts:** —

---

## T8.6 Installer Windows (electron-builder, NSIS) 🟡

**Butuh:** T7.3, T8.2–T8.4

**Files:**
- Create: `electron-builder.yml`, `build/icon.svg`, `scripts/make-icon.mjs`, `scripts/check-pack.mjs`
- Modify: `package.json` (skrip dan pemindahan dependensi), `src/main/index.ts` (pengerasan jendela)

- [ ] **Step 1: Pindahkan dependensi renderer ke `devDependencies`** (sudah ter-bundel Vite; memperkecil installer): `npm i -D react react-dom recharts zustand @tanstack/react-query lucide-react clsx tailwind-merge @fontsource/plus-jakarta-sans @fontsource/dm-sans @fontsource/fira-code`. Yang tetap di `dependencies`: `better-sqlite3`, `zod`, `date-fns`, `exceljs`, `pdfkit` (dipakai main yang di-external).
- [ ] **Step 2: `electron-builder.yml`**

```yaml
appId: id.kerabat.finance
productName: Kerabat Finance
copyright: Kerabat Finance
directories:
  buildResources: build
  output: dist
files:
  - out/**
  - package.json
asarUnpack:
  - "**/node_modules/better-sqlite3/**/*"
npmRebuild: true
win:
  target:
    - target: nsis
      arch: [x64]
  icon: build/icon.ico
nsis:
  oneClick: false
  perMachine: false
  allowToChangeInstallationDirectory: true
  createDesktopShortcut: true
  createStartMenuShortcut: true
  deleteAppDataOnUninstall: false
  language: "1057"
```

- [ ] **Step 3: Ikon.** `npm i -D sharp png-to-ico`. `build/icon.svg`: persegi membulat 256×256 `#0F172A` dengan huruf "Rp" putih (font bawaan sistem, tebal). `scripts/make-icon.mjs`: `sharp('build/icon.svg').resize(256,256).png().toBuffer()` → `pngToIco` → tulis `build/icon.ico` (juga `build/icon.png`). Jalankan sekali: `node scripts/make-icon.mjs`.
- [ ] **Step 4: Skrip `package.json`**

```json
{
  "scripts": {
    "icon": "node scripts/make-icon.mjs",
    "pack": "node scripts/ensure-abi.mjs electron && electron-vite build && electron-builder --dir && node scripts/check-pack.mjs",
    "build:win": "node scripts/ensure-abi.mjs electron && electron-vite build && electron-builder --win --x64"
  }
}
```

`scripts/check-pack.mjs` memeriksa keberadaan `dist/win-unpacked/Kerabat Finance.exe` dan `dist/win-unpacked/resources/app.asar.unpacked/node_modules/better-sqlite3/build/Release/better_sqlite3.node`; keluar dengan kode 1 beserta pesan bila ada yang hilang.
- [ ] **Step 5: Pengerasan di `src/main/index.ts`** — `app.requestSingleInstanceLock()` (keluar bila gagal; fokuskan jendela pada `second-instance`), `Menu.setApplicationMenu(null)` bila `app.isPackaged`, tutup DevTools bila `app.isPackaged` (`webContents.on('devtools-opened', () => webContents.closeDevTools())`), `webContents.setWindowOpenHandler(() => ({ action: 'deny' }))`, dan `webContents.on('will-navigate', (e) => e.preventDefault())`.
- [ ] **Step 6: Verifikasi (sekali)** — `npm run pack` → berhasil dan `check-pack` mencetak `OK`. Build NSIS penuh (`npm run build:win`) cukup dijalankan **sekali** di T8.7.
- [ ] **Step 7: Commit** — `git add -A && git commit -m "build: electron-builder nsis, ikon, pengerasan jendela"`

**Verify:** `npm run pack`. **Impacts:** —

---

## T8.7 Smoke test E2E + checklist rilis 🟡

**Butuh:** T8.6

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `docs/RELEASE_CHECKLIST.md`
- Modify: `package.json` (devDependency `@playwright/test`, skrip `e2e`)

Berkas `*.spec.ts` di `tests/e2e` tidak terpilih oleh vitest (`include` hanya `*.test.*`). Jalankan **sekali** menjelang rilis, bukan per task.

- [ ] **Step 1: Instal** — `npm i -D @playwright/test` (tidak perlu mengunduh peramban; Electron dipakai langsung).
- [ ] **Step 2: `playwright.config.ts`** — `testDir: 'tests/e2e'`, `timeout: 60_000`, `workers: 1`, `reporter: 'list'`.
- [ ] **Step 3: `tests/e2e/smoke.spec.ts`** — memakai `_electron.launch({ args: ['out/main/index.js', '--user-data-dir=' + tmpDir] })` dengan folder data sementara baru:
  1. Ukur waktu dari `launch` sampai jendela pertama `domcontentloaded`; cetak dengan `console.log`; assert `< 5000` ms (ambang longgar karena CI; target produk 2,5 detik diukur manual di checklist).
  2. Onboarding: isi nama "Toko E2E", pilih Kas di toko, isi saldo `5000000`, simpan → halaman Beranda menampilkan teks `Uang Anda Sekarang` dan `Rp 5.000.000`.
  3. Klik **Catat Uang Masuk**, isi `750000`, pilih kategori dan rekening pertama, **Simpan** → toast berisi `tersimpan`; kartu laba menampilkan `Rp 750.000`.
  4. Buka **Cadangan Data** → **Cadangkan sekarang** → pesan sukses; assert ada berkas `kerabat_finance_*.db` di `<tmpDir>/backups`.
  5. Tutup aplikasi; buka ulang dengan folder data yang sama → langsung ke Beranda (tanpa onboarding) dan angka `Rp 750.000` masih ada.
  Gunakan selektor aksesibel (`getByRole`, `getByLabel`, `getByText`), bukan kelas CSS.
- [ ] **Step 4: Jalankan** — `npm run build` lalu `npx playwright test tests/e2e` → PASS. Lalu `npm run build:win` sekali dan pastikan `dist/*.exe` terbentuk.
- [ ] **Step 5: `docs/RELEASE_CHECKLIST.md`** — daftar uji **manual oleh pengguna** (tidak dapat diotomasi agen): pasang installer di Windows 10 bersih dan Windows 11 bersih; jalankan tanpa internet (putuskan jaringan) dan pastikan semua fitur jalan; ukur *cold start* dengan stopwatch (< 2,5 detik); buat transaksi, tutup paksa lewat Task Manager saat menyimpan, buka lagi dan pastikan data utuh; backup lalu restore di aplikasi terpasang; kunci PIN dan buka ulang; uninstall → data di `%APPDATA%` tetap ada; instal ulang dan data kembali. Setiap butir memiliki kotak centang dan kolom catatan.
- [ ] **Step 6: Commit** — `git add -A && git commit -m "test(e2e): smoke test dan checklist rilis"`

**Verify:** `npx playwright test tests/e2e` (sekali). **Impacts:** —

**Gate T8 (sekali):** INDEX §8 baris T8. **Gate Rilis:** `npm run build:win` + `npx playwright test tests/e2e` hijau, lalu serahkan `docs/RELEASE_CHECKLIST.md` kepada pengguna.
