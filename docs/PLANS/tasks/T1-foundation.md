# T1 — Fondasi

Konteks wajib: INDEX bagian 1–5. Kode di bawah adalah bentuk final; salin apa adanya lalu sesuaikan hanya bila tes gagal.

---

## T1.1 Scaffold proyek, git, konfigurasi build/tes 🟢

**Butuh:** —

**Files:**
- Create: `.gitignore`, `package.json` (via `npm init`), `tsconfig.json`, `electron.vite.config.ts`, `vitest.config.ts`, `tailwind.config.js`, `postcss.config.js`
- Create: `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/index.html`, `src/renderer/src/main.tsx`
- Create: `tests/sanity.test.ts`

**Produces:** alias `@main/*`, `@preload/*`, `@renderer/*`, `@shared/*`; skrip `test`, `dev`, `build`, `typecheck`.

- [ ] **Step 1: Inisialisasi git dan ignore**

```bash
git init
```

`.gitignore`:

```text
node_modules
out
dist
coverage
*.db
*.db-wal
*.db-shm
.superpowers
```

- [ ] **Step 2: Instal dependensi (satu perintah per kelompok)**

```bash
npm init -y
npm i better-sqlite3 zod date-fns lucide-react clsx tailwind-merge zustand @tanstack/react-query recharts exceljs pdfkit react react-dom @fontsource/plus-jakarta-sans @fontsource/dm-sans @fontsource/fira-code
npm i -D electron electron-vite vite @vitejs/plugin-react typescript tailwindcss@3 tailwindcss-animate postcss autoprefixer vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @types/node @types/react @types/react-dom @types/better-sqlite3 @types/pdfkit @electron/rebuild electron-builder tsx
```

- [ ] **Step 3: Edit `package.json`** — tetapkan field berikut (biarkan `dependencies` hasil instal):

```json
{
  "name": "kerabat-finance-desktop",
  "version": "1.0.0",
  "main": "./out/main/index.js",
  "scripts": {
    "postinstall": "node -e \"require('fs').writeFileSync('node_modules/.abi-target','node')\"",
    "dev": "node scripts/ensure-abi.mjs electron && electron-vite dev",
    "build": "node scripts/ensure-abi.mjs electron && electron-vite build",
    "test": "node scripts/ensure-abi.mjs node && vitest run",
    "test:watch": "node scripts/ensure-abi.mjs node && vitest",
    "test:coverage": "node scripts/ensure-abi.mjs node && vitest run --coverage",
    "typecheck": "tsc --noEmit"
  }
}
```

Catatan: `npx vitest run <path>` langsung hanya aman bila ABI sedang `node`. Bila ragu, jalankan `node scripts/ensure-abi.mjs node` sekali (skrip hanya membangun ulang saat target berganti; lihat T1.2).

- [ ] **Step 4: `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler",
    "strict": true, "jsx": "react-jsx", "noEmit": true, "skipLibCheck": true,
    "esModuleInterop": true, "resolveJsonModule": true,
    "types": ["vite/client", "node"],
    "paths": {
      "@main/*": ["./src/main/*"],
      "@preload/*": ["./src/preload/*"],
      "@renderer/*": ["./src/renderer/src/*"],
      "@shared/*": ["./src/shared/*"]
    }
  },
  "include": ["src", "tests", "scripts", "electron.vite.config.ts", "vitest.config.ts"]
}
```

- [ ] **Step 5: `electron.vite.config.ts`** (zod harus ikut ter-bundle di preload karena preload ber-sandbox)

```ts
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const alias = {
  '@main': resolve('src/main'),
  '@preload': resolve('src/preload'),
  '@renderer': resolve('src/renderer/src'),
  '@shared': resolve('src/shared')
};

export default defineConfig({
  main: { plugins: [externalizeDepsPlugin()], resolve: { alias } },
  preload: { plugins: [externalizeDepsPlugin({ exclude: ['zod'] })], resolve: { alias } },
  renderer: { plugins: [react()], resolve: { alias } }
});
```

- [ ] **Step 6: `vitest.config.ts`** (tes renderer memakai komentar `// @vitest-environment jsdom` di baris pertama berkasnya)

```ts
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@main': resolve('src/main'),
      '@preload': resolve('src/preload'),
      '@renderer': resolve('src/renderer/src'),
      '@shared': resolve('src/shared')
    }
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    globals: true,   // agar Testing Library membersihkan DOM otomatis antar tes
    coverage: {
      provider: 'v8',
      include: ['src/main/services/accounting/**'],
      thresholds: { lines: 95 }
    }
  }
});
```

- [ ] **Step 7: Tailwind/PostCSS** — `postcss.config.js`: `module.exports = { plugins: { tailwindcss: {}, autoprefixer: {} } };`. `tailwind.config.js`: salin blok di `docs/DESIGN_SYSTEM.md` §9 (baris 227–294) apa adanya, ubah `content` menjadi `['./src/renderer/**/*.{ts,tsx,html}']`.

- [ ] **Step 8: Berkas minimal agar build lolos**

`src/main/index.ts`:

```ts
import { app, BrowserWindow } from 'electron';
import { join } from 'node:path';

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280, height: 800, show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false, contextIsolation: true, sandbox: true
    }
  });
  win.once('ready-to-show', () => win.show());
  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
```

`src/preload/index.ts`: `export {};`

`src/renderer/index.html`:

```html
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:" />
    <title>Kerabat Finance</title>
  </head>
  <body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

`src/renderer/src/main.tsx`:

```tsx
import { createRoot } from 'react-dom/client';
createRoot(document.getElementById('root')!).render(<div>Kerabat Finance</div>);
```

- [ ] **Step 9: Tes sanity**

`tests/sanity.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
describe('sanity', () => { it('berjalan', () => { expect(1 + 1).toBe(2); }); });
```

- [ ] **Step 10: Verifikasi (sekali)**

Run: `npx vitest run tests/sanity.test.ts` → PASS. Run: `npm run typecheck` → tanpa error. Run: `npx electron-vite build` → sukses (membuktikan alias + konfigurasi).

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "chore: scaffold electron-vite, vitest, tailwind"
```

**Verify:** `npx vitest run tests/sanity.test.ts`. **Impacts:** —

---

## T1.2 Koneksi SQLite, migrator, skrip ABI, helper tes 🟡

**Butuh:** T1.1

**Files:**
- Create: `scripts/ensure-abi.mjs`, `src/main/database/connection.ts`, `src/main/database/migrator.ts`, `src/main/database/migrations/.gitkeep`
- Create: `tests/helpers/db.ts`, `tests/database/migrator.test.ts`

**Interfaces — Produces:**
`openDatabase(file: string): Database.Database`; `listMigrations(): Migration[]`; `runMigrations(db, migrations?: Migration[]): number` (jumlah migrasi baru); `createTestDb(): Database.Database`.

**Mengapa skrip ABI:** `better-sqlite3` dikompilasi untuk satu ABI saja. Electron dan Node berbeda ABI. Skrip menulis penanda `node_modules/.abi-target` dan hanya membangun ulang saat target berganti, sehingga `npm test` berulang tidak memakan waktu.

- [ ] **Step 1: `scripts/ensure-abi.mjs`**

```js
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const target = process.argv[2];
if (!['node', 'electron'].includes(target)) {
  console.error('pemakaian: node scripts/ensure-abi.mjs <node|electron>');
  process.exit(2);
}
const marker = 'node_modules/.abi-target';
const current = existsSync(marker) ? readFileSync(marker, 'utf8').trim() : '';
if (current === target) process.exit(0);
const cmd = target === 'node' ? 'npm rebuild better-sqlite3' : 'npx @electron/rebuild -f -w better-sqlite3';
execSync(cmd, { stdio: 'inherit' });
writeFileSync(marker, target);
```

- [ ] **Step 2: Tulis tes yang gagal** — `tests/database/migrator.test.ts`

```ts
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { runMigrations, type Migration } from '@main/database/migrator';
import { openDatabase } from '@main/database/connection';

const fake: Migration[] = [
  { version: 1, name: 'a', sql: 'CREATE TABLE a (id INTEGER PRIMARY KEY);' },
  { version: 2, name: 'b', sql: 'CREATE TABLE b (id INTEGER PRIMARY KEY);' }
];

describe('migrator', () => {
  it('menjalankan migrasi berurutan dan idempoten', () => {
    const db = new Database(':memory:');
    expect(runMigrations(db, fake)).toBe(2);
    expect(runMigrations(db, fake)).toBe(0);
    const versions = db.prepare('SELECT version FROM schema_migrations ORDER BY version').pluck().all();
    expect(versions).toEqual([1, 2]);
  });

  it('membatalkan migrasi yang gagal tanpa mencatat versinya', () => {
    const db = new Database(':memory:');
    const bad: Migration[] = [{ version: 1, name: 'bad', sql: 'CREATE TABLE x (id INTEGER); SELEKT 1;' }];
    expect(() => runMigrations(db, bad)).toThrow();
    expect(db.prepare('SELECT COUNT(*) FROM schema_migrations').pluck().get()).toBe(0);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name='x'").get()).toBeUndefined();
  });

  it('openDatabase mengaktifkan foreign_keys', () => {
    const db = openDatabase(':memory:');
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
  });
});
```

- [ ] **Step 3: Jalankan, pastikan gagal** — `npx vitest run tests/database/migrator.test.ts` → FAIL (modul belum ada).

- [ ] **Step 4: `src/main/database/connection.ts`**

```ts
import Database from 'better-sqlite3';

export function openDatabase(file: string): Database.Database {
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma("encoding = 'UTF-8'");
  db.pragma('busy_timeout = 5000');
  return db;
}
```

- [ ] **Step 5: `src/main/database/migrator.ts`**

```ts
import type Database from 'better-sqlite3';

export interface Migration { version: number; name: string; sql: string }

const files = import.meta.glob('./migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export function listMigrations(): Migration[] {
  return Object.entries(files)
    .map(([path, sql]) => {
      const m = /(\d+)_(.+)\.sql$/.exec(path);
      if (!m) throw new Error(`Nama migrasi tidak valid: ${path}`);
      return { version: Number(m[1]), name: m[2], sql };
    })
    .sort((a, b) => a.version - b.version);
}

export function runMigrations(db: Database.Database, migrations: Migration[] = listMigrations()): number {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  const done = new Set<number>(db.prepare('SELECT version FROM schema_migrations').pluck().all() as number[]);
  let applied = 0;
  for (const m of migrations) {
    if (done.has(m.version)) continue;
    db.transaction(() => {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(m.version, m.name);
    })();
    applied++;
  }
  return applied;
}
```

- [ ] **Step 6: `tests/helpers/db.ts`**

```ts
import Database from 'better-sqlite3';
import { runMigrations } from '@main/database/migrator';

export function createTestDb(): Database.Database {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  runMigrations(db);
  return db;
}
```

- [ ] **Step 7: Jalankan** — `node scripts/ensure-abi.mjs node` lalu `npx vitest run tests/database/migrator.test.ts` → PASS.

- [ ] **Step 8: Commit** — `git add -A && git commit -m "feat(db): koneksi sqlite, migrator, skrip abi"`

**Verify:** `npx vitest run tests/database/migrator.test.ts`. **Impacts:** —

---

## T1.3 Migrasi skema 26 tabel + trigger immutabilitas 🔴

**Butuh:** T1.2

**Files:**
- Create: `scripts/extract-ddl.mjs` (sekali pakai), `src/main/database/migrations/001_initial_schema.sql`, `src/main/database/migrations/002_immutability_triggers.sql`
- Test: `tests/database/schema.test.ts`

**Jangan mengetik ulang DDL.** `docs/DATABASES.md` §3–§4 sudah berisi DDL final; ekstrak dengan skrip.

- [ ] **Step 1: `scripts/extract-ddl.mjs`**

```js
import { readFileSync, writeFileSync } from 'node:fs';

const FENCE = '`'.repeat(3);
const text = readFileSync('docs/DATABASES.md', 'utf8');
const from = text.indexOf('## 3. Skema Lengkap');
const to = text.indexOf('## 5. Data Awal');
if (from < 0 || to < 0) throw new Error('Penanda bagian DATABASES.md tidak ditemukan');
const re = new RegExp(FENCE + 'sql\\n([\\s\\S]*?)' + FENCE, 'g');
const blocks = [...text.slice(from, to).matchAll(re)].map((m) => m[1]);
writeFileSync('src/main/database/migrations/001_initial_schema.sql', blocks.join('\n'));
console.log(`blok SQL: ${blocks.length}`);
```

Run: `node scripts/extract-ddl.mjs` → mencetak `blok SQL: 7` (bagian 3.1–3.6 masing-masing satu blok, ditambah satu blok indeks di bagian 4). Bila angkanya berbeda, periksa penanda bagian di `docs/DATABASES.md` sebelum lanjut.

- [ ] **Step 2: `002_immutability_triggers.sql`**

```sql
CREATE TRIGGER IF NOT EXISTS trg_journal_lines_no_update BEFORE UPDATE ON journal_lines
BEGIN SELECT RAISE(ABORT, 'IMMUTABLE_JOURNAL'); END;

CREATE TRIGGER IF NOT EXISTS trg_journal_lines_no_delete BEFORE DELETE ON journal_lines
BEGIN SELECT RAISE(ABORT, 'IMMUTABLE_JOURNAL'); END;

CREATE TRIGGER IF NOT EXISTS trg_journal_entries_no_delete BEFORE DELETE ON journal_entries
BEGIN SELECT RAISE(ABORT, 'IMMUTABLE_JOURNAL'); END;

-- Satu-satunya UPDATE yang diizinkan: POSTED -> REVERSED tanpa mengubah kolom lain.
CREATE TRIGGER IF NOT EXISTS trg_journal_entries_guard_update BEFORE UPDATE ON journal_entries
WHEN NOT (
  OLD.status = 'POSTED' AND NEW.status = 'REVERSED'
  AND NEW.id = OLD.id AND NEW.business_id = OLD.business_id
  AND NEW.journal_number = OLD.journal_number AND NEW.journal_date = OLD.journal_date
  AND NEW.description = OLD.description AND NEW.source_module = OLD.source_module
  AND NEW.transaction_id IS OLD.transaction_id
)
BEGIN SELECT RAISE(ABORT, 'IMMUTABLE_JOURNAL'); END;
```

- [ ] **Step 3: Tes** — `tests/database/schema.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { createTestDb } from '../helpers/db';

const INDEXES = [
  'idx_journal_lines_account_entry', 'idx_journal_entries_date_status', 'idx_journal_entries_business_date',
  'idx_transactions_date', 'idx_transactions_business_type', 'idx_invoices_due_status',
  'idx_bills_due_status', 'idx_settlements_doc', 'idx_accounting_periods_lookup'
];

function seed(db: ReturnType<typeof createTestDb>) {
  db.prepare("INSERT INTO businesses (id, name, business_type) VALUES ('b1','Toko','RETAIL')").run();
  const acc = db.prepare(`INSERT INTO accounts (id, business_id, code, name, account_type, normal_balance)
    VALUES (?, 'b1', ?, ?, ?, ?)`);
  acc.run('a1', '1101', 'Kas', 'ASSET', 'DEBIT');
  acc.run('a2', '4101', 'Jual', 'REVENUE', 'CREDIT');
  db.prepare(`INSERT INTO journal_entries (id, business_id, journal_number, journal_date, description, source_module)
    VALUES ('j1','b1','JRN-202601-0001','2026-01-05','uji','MANUAL')`).run();
  const line = db.prepare('INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES (?, ?, ?, ?, ?)');
  line.run('l1', 'j1', 'a1', 1000, 0);
  line.run('l2', 'j1', 'a2', 0, 1000);
}

describe('skema', () => {
  it('membuat 26 tabel dan 9 indeks kinerja', () => {
    const db = createTestDb();
    const tables = db.prepare("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").pluck().get();
    expect(tables).toBe(26);
    const idx = db.prepare("SELECT name FROM sqlite_master WHERE type='index'").pluck().all() as string[];
    for (const name of INDEXES) expect(idx).toContain(name);
  });

  it('menegakkan foreign key dan CHECK baris jurnal', () => {
    const db = createTestDb(); seed(db);
    expect(() => db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('x','j1','tidak-ada',1,0)").run()).toThrow(/FOREIGN KEY/);
    expect(() => db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('y','j1','a1',5,5)").run()).toThrow(/CHECK/);
    expect(() => db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('z','j1','a1',0,0)").run()).toThrow(/CHECK/);
  });

  it('menolak UPDATE/DELETE jurnal kecuali POSTED->REVERSED', () => {
    const db = createTestDb(); seed(db);
    expect(() => db.prepare("UPDATE journal_lines SET debit = 9 WHERE id='l1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
    expect(() => db.prepare("DELETE FROM journal_lines WHERE id='l1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
    expect(() => db.prepare("DELETE FROM journal_entries WHERE id='j1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
    expect(() => db.prepare("UPDATE journal_entries SET description='ubah' WHERE id='j1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
    db.prepare("UPDATE journal_entries SET status='REVERSED' WHERE id='j1'").run();
    expect(db.prepare("SELECT status FROM journal_entries WHERE id='j1'").pluck().get()).toBe('REVERSED');
    expect(() => db.prepare("UPDATE journal_entries SET status='POSTED' WHERE id='j1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
  });
});
```

- [ ] **Step 4: Jalankan** — `npx vitest run tests/database/schema.test.ts` → PASS. Bila jumlah tabel ≠ 26, periksa apakah blok SQL terlewat oleh ekstraksi; jangan mengubah tes.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat(db): skema 26 tabel dan trigger immutabilitas jurnal"`

**Verify:** `npx vitest run tests/database/schema.test.ts`. **Impacts:** `tests/database/migrator.test.ts` (tidak perlu dijalankan ulang; migrator tidak berubah).

---

## T1.4 Util bersama, seed COA, `BusinessService.setup` 🟡

**Butuh:** T1.3

**Files:**
- Create: `src/shared/types.ts`, `src/shared/errors.ts` (isi persis dari INDEX §4), `src/shared/money.ts`
- Create: `src/main/utils/id.ts`, `src/main/utils/date.ts`, `src/main/utils/numbering.ts`, `src/main/database/sql.ts`
- Create: `src/main/database/seed/default-coa.ts`, `src/main/database/seed/default-categories.ts`
- Create: `src/main/services/business.service.ts`
- Modify: `tests/helpers/db.ts` (tambah `makeBusiness`)
- Test: `tests/shared/money.test.ts`, `tests/business/setup.test.ts`

**Interfaces — Produces:**

```ts
// money.ts
export function assertRupiah(n: unknown, field?: string): asserts n is number; // integer aman, >= 0, else AppError INVALID_AMOUNT
export function formatIDR(amount: number, options?: { showSign?: boolean; accountingFormat?: boolean }): string;
export function parseRupiah(text: string): number; // '1.500.000' -> 1500000, '' -> 0
// date.ts
export function periodKeyOf(date: IsoDate): string;           // '2026-01-15' -> '2026-01'
export function monthRange(periodKey: string): { start: IsoDate; end: IsoDate };
export function lastDayOfMonth(year: number, month: number): number;
// numbering.ts
export function nextNumber(db: Database.Database, table: 'transactions'|'journal_entries'|'invoices'|'bills',
  column: 'transaction_number'|'journal_number'|'invoice_number'|'bill_number',
  businessId: string, prefix: string, date: IsoDate): string; // 'TRX-202601-0001'
// business.service.ts
export class BusinessService {
  setup(input: z.input<typeof SetupBusinessSchema>): Ctx;       // BUSINESS_EXISTS bila sudah ada
  getProfile(): BusinessProfile | null;
  updateProfile(ctx: Ctx, patch: Partial<Pick<BusinessProfile,'name'|'address'|'phone'|'businessType'>>): BusinessProfile;
}
// tests/helpers/db.ts
export function makeBusiness(db): { ctx: Ctx; acc: Record<string, string> };
```

- [ ] **Step 1: Salin `types.ts` dan `errors.ts` dari INDEX §4.** Tambahkan di `errors.ts` tidak ada kode lain.

- [ ] **Step 2: Tes `tests/shared/money.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { assertRupiah, formatIDR, parseRupiah } from '@shared/money';

describe('money', () => {
  it('assertRupiah menolak pecahan, negatif, NaN', () => {
    expect(() => assertRupiah(10.5)).toThrow(/INVALID_AMOUNT|bilangan bulat/);
    expect(() => assertRupiah(-1)).toThrow();
    expect(() => assertRupiah(NaN)).toThrow();
    expect(() => assertRupiah(1500000)).not.toThrow();
  });
  it('formatIDR memformat Rupiah penuh', () => {
    expect(formatIDR(1500000).replace(/\s/g, ' ')).toBe('Rp 1.500.000');
    expect(formatIDR(-750000, { accountingFormat: true }).replace(/\s/g, ' ')).toBe('(Rp 750.000)');
    expect(formatIDR(4500000, { showSign: true }).replace(/\s/g, ' ')).toBe('+Rp 4.500.000');
  });
  it('parseRupiah membuang pemisah ribuan', () => {
    expect(parseRupiah('1.500.000')).toBe(1500000);
    expect(parseRupiah('Rp 2.000')).toBe(2000);
    expect(parseRupiah('')).toBe(0);
  });
});
```

- [ ] **Step 3: `src/shared/money.ts`** — `formatIDR` disalin dari `docs/DESIGN_SYSTEM.md` §3.2 (baris 66–80). Tambahkan:

```ts
import { AppError } from './errors';

export function assertRupiah(n: unknown, field = 'amount'): asserts n is number {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) {
    throw new AppError('INVALID_AMOUNT', `${field} harus bilangan bulat Rupiah >= 0`, { field, value: n });
  }
}

export function parseRupiah(text: string): number {
  const digits = text.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}
```

Catatan: pesan `formatIDR` memakai `Intl.NumberFormat('id-ID', …)` yang menyisipkan spasi tak-pecah; tes menormalkan spasi.

- [ ] **Step 4: Util main**

`src/main/utils/id.ts`: `import { randomUUID } from 'node:crypto'; export const newId = (): string => randomUUID();`

`src/main/database/sql.ts`: `export const COUNTED_JOURNAL = "je.status IN ('POSTED','REVERSED')";`

`src/main/utils/date.ts`:

```ts
import type { IsoDate } from '@shared/types';

export const periodKeyOf = (date: IsoDate): string => date.slice(0, 7);
export function lastDayOfMonth(year: number, month: number): number { return new Date(Date.UTC(year, month, 0)).getUTCDate(); }
export function monthRange(periodKey: string): { start: IsoDate; end: IsoDate } {
  const [y, m] = periodKey.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(lastDayOfMonth(y, m))}` };
}
```

`src/main/utils/numbering.ts`:

```ts
import type Database from 'better-sqlite3';
import type { IsoDate } from '@shared/types';

export function nextNumber(
  db: Database.Database,
  table: 'transactions' | 'journal_entries' | 'invoices' | 'bills',
  column: 'transaction_number' | 'journal_number' | 'invoice_number' | 'bill_number',
  businessId: string, prefix: string, date: IsoDate
): string {
  const ym = date.slice(0, 7).replace('-', '');
  const head = `${prefix}-${ym}-`;
  const row = db.prepare(
    `SELECT MAX(CAST(substr(${column}, length(?) + 1) AS INTEGER)) AS n FROM ${table} WHERE business_id = ? AND ${column} LIKE ?`
  ).get(head, businessId, `${head}%`) as { n: number | null };
  return `${head}${String((row.n ?? 0) + 1).padStart(4, '0')}`;
}
```

- [ ] **Step 5: Seed COA** — `src/main/database/seed/default-coa.ts` (30 akun; D-7 dan D-8 sudah diterapkan):

```ts
import type { AccountType, CashFlowActivity } from '@shared/types';

export interface CoaSeed { code: string; name: string; type: AccountType; normal: 'DEBIT' | 'CREDIT'; cf: CashFlowActivity; system: boolean }
const a = (code: string, name: string, type: AccountType, normal: 'DEBIT' | 'CREDIT', cf: CashFlowActivity, system = true): CoaSeed =>
  ({ code, name, type, normal, cf, system });

export const DEFAULT_COA: CoaSeed[] = [
  a('1101', 'Kas Tunai (Petty Cash)', 'ASSET', 'DEBIT', 'NONE'),
  a('1102', 'Kas Operasional / Toko', 'ASSET', 'DEBIT', 'NONE'),
  a('1201', 'Rekening Bank Utama', 'ASSET', 'DEBIT', 'NONE'),
  a('1202', 'Rekening Bank Cadangan', 'ASSET', 'DEBIT', 'NONE', false),
  a('1203', 'Dompet Digital (E-Wallet)', 'ASSET', 'DEBIT', 'NONE', false),
  a('1301', 'Piutang Usaha', 'ASSET', 'DEBIT', 'OPERATING'),
  a('1401', 'Persediaan Barang Dagang', 'ASSET', 'DEBIT', 'OPERATING'),
  a('1501', 'Peralatan & Mesin Usaha', 'ASSET', 'DEBIT', 'INVESTING'),
  a('1502', 'Akumulasi Penyusutan Peralatan', 'ASSET', 'CREDIT', 'INVESTING'),
  a('1503', 'Kendaraan Operasional', 'ASSET', 'DEBIT', 'INVESTING', false),
  a('1504', 'Akumulasi Penyusutan Kendaraan', 'ASSET', 'CREDIT', 'INVESTING', false),
  a('2101', 'Utang Usaha', 'LIABILITY', 'CREDIT', 'OPERATING'),
  a('2201', 'Utang Bank / Pinjaman Usaha', 'LIABILITY', 'CREDIT', 'FINANCING'),
  a('2301', 'Utang Gaji & Beban Akrual', 'LIABILITY', 'CREDIT', 'OPERATING'),
  a('3101', 'Modal Pemilik', 'EQUITY', 'CREDIT', 'FINANCING'),
  a('3201', 'Penarikan Pribadi (Prive)', 'EQUITY', 'DEBIT', 'FINANCING'),
  a('3301', 'Laba Ditahan', 'EQUITY', 'CREDIT', 'NONE'),
  a('4101', 'Pendapatan Penjualan Barang', 'REVENUE', 'CREDIT', 'OPERATING'),
  a('4201', 'Pendapatan Jasa / Layanan', 'REVENUE', 'CREDIT', 'OPERATING'),
  a('5101', 'Beban Pokok Penjualan (HPP)', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6101', 'Beban Gaji & Upah Karyawan', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6201', 'Beban Sewa Tempat Usaha', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6301', 'Beban Listrik, Air & Internet', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6401', 'Beban Pemasaran & Promosi', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6501', 'Beban Penyusutan Aset Tetap', 'EXPENSE', 'DEBIT', 'NONE'),
  a('6901', 'Beban Operasional Lainnya', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('7101', 'Pendapatan Bunga Bank', 'REVENUE', 'CREDIT', 'OPERATING'),
  a('7201', 'Keuntungan Pelepasan Aset', 'REVENUE', 'CREDIT', 'INVESTING'),
  a('8101', 'Biaya Administrasi Bank', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('8201', 'Kerugian Pelepasan Aset', 'EXPENSE', 'DEBIT', 'INVESTING')
];
```

`src/main/database/seed/default-categories.ts`:

```ts
export interface CategorySeed { name: string; type: 'INCOME' | 'EXPENSE'; code: string }
export const DEFAULT_CATEGORIES: CategorySeed[] = [
  { name: 'Penjualan barang', type: 'INCOME', code: '4101' },
  { name: 'Jasa / layanan', type: 'INCOME', code: '4201' },
  { name: 'Bunga bank', type: 'INCOME', code: '7101' },
  { name: 'Belanja stok barang', type: 'EXPENSE', code: '5101' },
  { name: 'Gaji karyawan', type: 'EXPENSE', code: '6101' },
  { name: 'Sewa tempat', type: 'EXPENSE', code: '6201' },
  { name: 'Listrik, air & internet', type: 'EXPENSE', code: '6301' },
  { name: 'Promosi', type: 'EXPENSE', code: '6401' },
  { name: 'Biaya admin bank', type: 'EXPENSE', code: '8101' },
  { name: 'Beli peralatan', type: 'EXPENSE', code: '1501' },
  { name: 'Pengeluaran lainnya', type: 'EXPENSE', code: '6901' }
];
```

- [ ] **Step 6: Tes setup** — `tests/business/setup.test.ts`

```ts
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
```

- [ ] **Step 7: `src/main/services/business.service.ts`**

```ts
import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';
import { newId } from '@main/utils/id';
import { DEFAULT_COA } from '@main/database/seed/default-coa';
import { DEFAULT_CATEGORIES } from '@main/database/seed/default-categories';

export const SetupBusinessSchema = z.object({
  name: z.string().trim().min(1),
  businessType: z.enum(['RETAIL', 'SERVICE', 'F&B', 'OTHER']),
  address: z.string().optional(),
  phone: z.string().optional(),
  fiscalYearStart: z.number().int().min(1).max(12).default(1),
  ownerUsername: z.string().trim().min(1).default('owner')
});

export interface BusinessProfile {
  id: string; name: string; businessType: string; address: string | null; phone: string | null;
  currency: string; fiscalYearStart: number; isSetupCompleted: boolean;
}

export class BusinessService {
  constructor(private readonly db: Database.Database) {}

  setup(input: z.input<typeof SetupBusinessSchema>): Ctx {
    const data = SetupBusinessSchema.parse(input);
    return this.db.transaction((): Ctx => {
      if (this.db.prepare('SELECT 1 FROM businesses LIMIT 1').get()) {
        throw new AppError('BUSINESS_EXISTS', 'Usaha sudah pernah disiapkan di komputer ini');
      }
      const businessId = newId();
      const userId = newId();
      this.db.prepare(`INSERT INTO businesses (id, name, business_type, address, phone, fiscal_year_start, is_setup_completed)
        VALUES (?, ?, ?, ?, ?, ?, 0)`).run(businessId, data.name, data.businessType, data.address ?? null, data.phone ?? null, data.fiscalYearStart);
      this.db.prepare("INSERT INTO users (id, business_id, username, role) VALUES (?, ?, ?, 'OWNER')").run(userId, businessId, data.ownerUsername);
      const insAcc = this.db.prepare(`INSERT INTO accounts (id, business_id, code, name, account_type, normal_balance, cash_flow_activity, is_system)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      const idByCode = new Map<string, string>();
      for (const c of DEFAULT_COA) {
        const id = newId(); idByCode.set(c.code, id);
        insAcc.run(id, businessId, c.code, c.name, c.type, c.normal, c.cf, c.system ? 1 : 0);
      }
      const insCat = this.db.prepare('INSERT INTO categories (id, business_id, name, type, account_id) VALUES (?, ?, ?, ?, ?)');
      for (const k of DEFAULT_CATEGORIES) insCat.run(newId(), businessId, k.name, k.type, idByCode.get(k.code)!);
      return { businessId, userId };
    })();
  }

  getProfile(): BusinessProfile | null {
    const r = this.db.prepare('SELECT * FROM businesses LIMIT 1').get() as Record<string, any> | undefined;
    if (!r) return null;
    return { id: r.id, name: r.name, businessType: r.business_type, address: r.address, phone: r.phone,
      currency: r.currency, fiscalYearStart: r.fiscal_year_start, isSetupCompleted: r.is_setup_completed === 1 };
  }

  updateProfile(ctx: Ctx, patch: Partial<Pick<BusinessProfile, 'name' | 'address' | 'phone' | 'businessType'>>): BusinessProfile {
    const cur = this.getProfile();
    if (!cur) throw new AppError('NOT_FOUND', 'Usaha belum disiapkan');
    const next = { ...cur, ...patch };
    this.db.prepare("UPDATE businesses SET name=?, business_type=?, address=?, phone=?, updated_at=datetime('now') WHERE id=?")
      .run(next.name, next.businessType, next.address, next.phone, ctx.businessId);
    return this.getProfile()!;
  }
}
```

Tambahkan `completeSetup(ctx)` yang mengubah `is_setup_completed = 1` (dipakai T3.7): `this.db.prepare('UPDATE businesses SET is_setup_completed=1 WHERE id=?').run(ctx.businessId)`.

- [ ] **Step 8: Tambah `makeBusiness` di `tests/helpers/db.ts`**

```ts
import { BusinessService } from '@main/services/business.service';
import type { Ctx } from '@shared/types';

export function makeBusiness(db: Database.Database): { ctx: Ctx; acc: Record<string, string> } {
  const ctx = new BusinessService(db).setup({ name: 'Toko Uji', businessType: 'RETAIL' });
  const rows = db.prepare('SELECT code, id FROM accounts WHERE business_id = ?').all(ctx.businessId) as { code: string; id: string }[];
  return { ctx, acc: Object.fromEntries(rows.map((r) => [r.code, r.id])) };
}
```

- [ ] **Step 9: Jalankan** — `npx vitest run tests/shared/money.test.ts tests/business/setup.test.ts` → PASS.
- [ ] **Step 10: Commit** — `git add -A && git commit -m "feat: util bersama, seed coa 30 akun, business setup"`

**Verify:** `npx vitest run tests/shared/money.test.ts tests/business/setup.test.ts`. **Impacts:** —

---

## T1.5 Kerangka IPC bertipe + preload + router 🟡

**Butuh:** T1.2 (ber-paralel dengan T1.3)

**Files:**
- Create: `src/shared/ipc/define.ts`, `src/shared/ipc/core.ts`, `src/shared/ipc/index.ts`
- Create: `src/main/ipc/router.ts`, `src/main/ipc/system.ipc.ts`
- Modify: `src/preload/index.ts`, `src/main/index.ts`
- Create: `src/renderer/src/lib/api.ts`
- Test: `tests/ipc/router.test.ts`

**Interfaces — Produces:** `out<O>()(zodSchema)`, `api`, `ApiChannel`, `InOf`, `OutOf`, `createRouter(registrar)`, `toIpcError(err)`, `call(channel, input)`.

- [ ] **Step 1: `src/shared/ipc/define.ts`**

```ts
import type { z, ZodTypeAny } from 'zod';

export interface Endpoint<I extends ZodTypeAny = ZodTypeAny, O = unknown> { input: I; _out?: O }
export const out = <O>() => <I extends ZodTypeAny>(input: I): Endpoint<I, O> => ({ input });
export type InOf<E> = E extends Endpoint<infer I, any> ? z.infer<I> : never;
export type OutOf<E> = E extends Endpoint<any, infer O> ? O : never;
```

- [ ] **Step 2: `core.ts` dan `index.ts`**

```ts
// src/shared/ipc/core.ts
import { z } from 'zod';
import { out } from './define';

export const coreApi = {
  'system:getSchemaVersion': out<{ version: number; tableCount: number }>()(z.undefined())
};
```

```ts
// src/shared/ipc/index.ts
import { coreApi } from './core';
export const api = { ...coreApi };
export type Api = typeof api;
export type ApiChannel = keyof Api;
export type { InOf, OutOf } from './define';
```

Fase berikutnya menambah satu `...xApi` di objek `api` (hanya di task IPC masing-masing).

- [ ] **Step 3: Tes dulu** — `tests/ipc/router.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { createRouter, type Registrar } from '@main/ipc/router';
import { registerSystem } from '@main/ipc/system.ipc';
import { AppError } from '@shared/errors';
import { listMigrations } from '@main/database/migrator';
import { createTestDb } from '../helpers/db';

function fakeRegistrar() {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  return { registrar, invoke: (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any> };
}

describe('IPC router', () => {
  it('mengembalikan data untuk kanal valid', async () => {
    const { registrar, invoke } = fakeRegistrar();
    registerSystem(createRouter(registrar), createTestDb());
    const res = await invoke('system:getSchemaVersion');
    expect(res.success).toBe(true);
    expect(res.data.version).toBe(listMigrations().at(-1)?.version ?? 0);
    expect(res.data.tableCount).toBeGreaterThan(0);
  });
  it('memetakan AppError ke error.code', async () => {
    const { registrar, invoke } = fakeRegistrar();
    createRouter(registrar)('system:getSchemaVersion', () => { throw new AppError('PERIOD_LOCKED', 'terkunci'); });
    const res = await invoke('system:getSchemaVersion');
    expect(res).toMatchObject({ success: false, error: { code: 'PERIOD_LOCKED' } });
  });
  it('menolak payload yang tidak lolos zod', async () => {
    const { registrar, invoke } = fakeRegistrar();
    registerSystem(createRouter(registrar), createTestDb());
    const res = await invoke('system:getSchemaVersion', { aneh: 1 });
    expect(res).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
});
```

- [ ] **Step 4: `src/main/ipc/router.ts`**

```ts
import { ZodError } from 'zod';
import { AppError } from '@shared/errors';
import { api, type ApiChannel, type InOf, type OutOf } from '@shared/ipc';
import type { IpcResponse } from '@shared/types';

export interface Registrar {
  handle(channel: string, fn: (event: unknown, payload: unknown) => Promise<unknown> | unknown): void;
}
export type Register = ReturnType<typeof createRouter>;

export function toIpcError(err: unknown): NonNullable<IpcResponse<never>['error']> {
  if (err instanceof AppError) return { code: err.code, message: err.message, details: err.details };
  if (err instanceof ZodError) return { code: 'VALIDATION_ERROR', message: 'Input tidak valid', details: err.flatten() };
  console.error(err);
  return { code: 'INTERNAL', message: 'Terjadi kesalahan tak terduga' };
}

export function createRouter(registrar: Registrar) {
  return function register<C extends ApiChannel>(
    channel: C,
    fn: (input: InOf<(typeof api)[C]>) => OutOf<(typeof api)[C]> | Promise<OutOf<(typeof api)[C]>>
  ): void {
    registrar.handle(channel, async (_event, payload) => {
      try {
        const input = api[channel].input.parse(payload) as InOf<(typeof api)[C]>;
        return { success: true, data: await fn(input) } satisfies IpcResponse<unknown>;
      } catch (err) {
        return { success: false, error: toIpcError(err) } satisfies IpcResponse<unknown>;
      }
    });
  };
}
```

- [ ] **Step 5: `src/main/ipc/system.ipc.ts`**

```ts
import type Database from 'better-sqlite3';
import type { Register } from './router';

export function registerSystem(register: Register, db: Database.Database): void {
  register('system:getSchemaVersion', () => ({
    version: db.prepare('SELECT COALESCE(MAX(version), 0) FROM schema_migrations').pluck().get() as number,
    tableCount: db.prepare("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").pluck().get() as number
  }));
}
```

- [ ] **Step 6: Preload dan renderer client**

`src/preload/index.ts`:

```ts
import { contextBridge, ipcRenderer } from 'electron';
import { api } from '@shared/ipc';

const allowed = new Set<string>(Object.keys(api));
contextBridge.exposeInMainWorld('api', {
  invoke: (channel: string, payload?: unknown) =>
    allowed.has(channel)
      ? ipcRenderer.invoke(channel, payload)
      : Promise.reject(new Error(`Kanal tidak diizinkan: ${channel}`))
});
```

`src/renderer/src/lib/api.ts` (hanya `import type` dari registry agar zod tidak masuk bundel renderer):

```ts
import type { api, ApiChannel, InOf, OutOf } from '@shared/ipc';
import { AppError, type ErrorCode } from '@shared/errors';
import type { IpcResponse } from '@shared/types';

declare global {
  interface Window { api: { invoke(channel: string, payload?: unknown): Promise<IpcResponse<unknown>> } }
}

export async function call<C extends ApiChannel>(channel: C, input?: InOf<(typeof api)[C]>): Promise<OutOf<(typeof api)[C]>> {
  const res = (await window.api.invoke(channel, input)) as IpcResponse<OutOf<(typeof api)[C]>>;
  if (!res.success) throw new AppError(res.error!.code as ErrorCode, res.error!.message, res.error!.details);
  return res.data as OutOf<(typeof api)[C]>;
}
```

- [ ] **Step 7: Sambungkan di `src/main/index.ts`** — setelah `app.whenReady()`: buka DB `openDatabase(join(app.getPath('userData'), 'kerabat_finance.db'))`, `runMigrations(db)`, `const register = createRouter({ handle: (c, f) => ipcMain.handle(c, f as never) })`, `registerSystem(register, db)`, lalu `createWindow()`. Pegang `db` di variabel modul untuk dipakai fase berikutnya.

- [ ] **Step 8: Jalankan** — `npx vitest run tests/ipc/router.test.ts` → PASS (bila T1.3 belum selesai, `tableCount` bisa 1; tes tetap lulus).
- [ ] **Step 9: Commit** — `git add -A && git commit -m "feat(ipc): kerangka ipc bertipe zod, preload, router"`

**Verify:** `npx vitest run tests/ipc/router.test.ts`. **Impacts:** —

---

## T1.6 Shell renderer, token desain, halaman cek koneksi 🟡

**Butuh:** T1.5

**Files:**
- Create: `src/renderer/src/styles.css`, `src/renderer/src/App.tsx`, `src/renderer/src/stores/nav.ts`
- Create: `src/renderer/src/components/layout/Sidebar.tsx`, `Header.tsx`, `PageContainer.tsx`
- Create: `src/renderer/src/pages/PlaceholderPage.tsx`, `src/renderer/src/pages/HealthPage.tsx`
- Modify: `src/renderer/src/main.tsx`
- Test: `tests/renderer/app-shell.test.tsx`

**Interfaces — Produces:** `NAV_ITEMS: { id: PageId; label: string }[]` (8 item, urutan di bawah); `useNav()` (zustand: `{ page, setPage }`); `PageId`.

Urutan menu (label bahasa owner, ikon Lucide): `dashboard` Beranda · `transactions` Uang Masuk & Keluar · `bills` Tagihan · `cash` Kas & Rekening · `assets` Aset & Anggaran · `reports` Laporan · `backup` Cadangan Data · `settings` Pengaturan. Acuan visual: `docs/mockups/dashboard2.html` (sidebar 248px, item tinggi 46px, aktif = navy).

- [ ] **Step 1: Tes dulu** — `tests/renderer/app-shell.test.tsx`

```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@renderer/App';
import { NAV_ITEMS, useNav } from '@renderer/stores/nav';

beforeEach(() => {
  useNav.setState({ page: 'dashboard' });
  (window as any).api = { invoke: vi.fn().mockResolvedValue({ success: true, data: { version: 2, tableCount: 26 } }) };
});

describe('App shell', () => {
  it('menampilkan 8 menu dengan bahasa owner', () => {
    render(<App />);
    expect(NAV_ITEMS).toHaveLength(8);
    for (const label of ['Beranda', 'Uang Masuk & Keluar', 'Tagihan', 'Kas & Rekening', 'Aset & Anggaran', 'Laporan', 'Cadangan Data', 'Pengaturan']) {
      expect(screen.getByRole('button', { name: new RegExp(label.replace('&', '&')) })).toBeInTheDocument();
    }
  });
  it('berpindah halaman saat menu diklik dan menandai aria-current', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /Laporan/ }));
    expect(screen.getByRole('button', { name: /Laporan/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Laporan' })).toBeInTheDocument();
  });
  it('HealthPage memanggil system:getSchemaVersion lewat IPC', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /Pengaturan/ }));
    expect(await screen.findByText(/26 tabel/)).toBeInTheDocument();
    expect((window as any).api.invoke).toHaveBeenCalledWith('system:getSchemaVersion', undefined);
  });
});
```

- [ ] **Step 2: Implementasi.**
  - `styles.css`: `@import '@fontsource/plus-jakarta-sans/600.css'` (+ 700, 800), `@fontsource/dm-sans/400.css` (+ 500, 600, 700), `@fontsource/fira-code/400.css` (+ 500, 600), lalu `@tailwind base; @tailwind components; @tailwind utilities;`. Tidak boleh ada `@import url(https://…)`.
  - `stores/nav.ts`: zustand store `useNav`, `NAV_ITEMS` sesuai urutan di atas.
  - `Sidebar.tsx`: `<nav aria-label="Navigasi utama">` berisi `<button>` per item; item aktif `aria-current="page"`, kelas `bg-navy text-white`; footer status "Data aman" statis dulu (T8.3 menghidupkan).
  - `PageContainer.tsx`: `<main>` dengan `<h1>` judul halaman, padding 32px, lebar maks 1180px.
  - `App.tsx` mengekspor `App` (Sidebar + Header + halaman aktif). `PlaceholderPage` menampilkan `<h1>{label}</h1>` ("Segera hadir" tidak boleh ada — tampilkan hanya judul). Halaman `settings` menampilkan `HealthPage` yang memanggil `call('system:getSchemaVersion')` dan merender `Skema versi {version}, {tableCount} tabel`.
  - `main.tsx`: impor `./styles.css`, render `<App />` dengan `QueryClientProvider`.

- [ ] **Step 3: Jalankan** — `npx vitest run tests/renderer/app-shell.test.tsx` → PASS.
- [ ] **Step 4: Build sekali** — `npx electron-vite build` → sukses (membuktikan renderer + preload + main ter-bundel; tanpa membuka jendela).
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat(ui): shell renderer, token desain, health page"`

**Verify:** `npx vitest run tests/renderer/app-shell.test.tsx`. **Impacts:** —

**Gate T1:** lihat INDEX §8 baris T1. Setelah hijau, centang `Gate T1` di PROGRESS. Cek manual opsional (oleh pengguna, bukan agen): `npm run dev` membuka jendela dan halaman Pengaturan menampilkan "26 tabel".
