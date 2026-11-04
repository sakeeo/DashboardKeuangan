# T5 — Modal, Prive, Aset Tetap & Anggaran

Konteks wajib: INDEX bagian 1–5. Tes di `tests/equity/`, `tests/assets/`, `tests/budget/`. Tabel: `transactions`, `assets`, `depreciation_records`, `budgets`. Keputusan terkait: D-6 (`CAPITAL`, `DRAWING`), D-7 (akun 7201/8201), D-8.

---

## T5.1 `EquityService` (tambah modal & ambil uang pribadi) 🟡

**Butuh:** T3.6

**Files:**
- Modify: `src/main/services/transaction.service.ts` (ekstrak `recordSourceTransaction`, perilaku `create` tidak berubah)
- Create: `src/shared/schemas/equity.ts`, `src/main/services/equity.service.ts`
- Test: `tests/equity/equity.test.ts`

**Interfaces — Produces:**

```ts
// transaction.service.ts — diekstrak dari create(), dipakai bersama
export function recordSourceTransaction(db: Database.Database, engine: AccountingEngine, ctx: Ctx, p: {
  type: 'INCOME'|'EXPENSE'|'TRANSFER'|'CAPITAL'|'DRAWING'; date: IsoDate; amount: number; description: string;
  referenceNumber?: string; idempotencyKey: string; lines: JournalLineInput[]; counterAccountId: string
}): { transactionId: string; journalId: string; transactionNumber: string; deduplicated: boolean };
// equity.ts
export const EquityEntrySchema = z.object({ date: IsoDateSchema, amount: RupiahPositiveSchema, financialAccountId: z.string(),
  description: z.string().max(200).optional(), idempotencyKey: z.string().min(8) });
export class EquityService {
  constructor(db: Database.Database, engine?: AccountingEngine)
  injectCapital(ctx: Ctx, input: z.input<typeof EquityEntrySchema>): TransactionResultLike   // Debit rekening, Kredit 3101; type CAPITAL
  withdrawDrawings(ctx: Ctx, input: z.input<typeof EquityEntrySchema>): TransactionResultLike // Debit 3201, Kredit rekening; type DRAWING
}
```

(`TransactionResultLike` = `{ transactionId; journalId; transactionNumber; deduplicated }`.) Deskripsi bawaan: "Tambah modal" / "Ambil uang pribadi". Prive **tidak** boleh menyentuh akun beban (INDEX/PRD §4.7). Pembalikan memakai `TransactionService.reverse` apa adanya.

- [ ] **Step 1: Refactor aman.** Pindahkan langkah (2) idempotensi, (4) INSERT `transactions`, (5) `engine.post`, (6) tautan jurnal, (7) `transaction_lines`, (8) audit dari `create` ke `recordSourceTransaction`; `create` memanggilnya. Jalankan `npx vitest run tests/cash/transaction.create.test.ts tests/cash/transaction.reverse-list.test.ts` → harus tetap PASS **sebelum** lanjut.
- [ ] **Step 2: Tes `tests/equity/equity.test.ts`** — fixture `makeBusiness` + `makeCashBank`. Kasus: (a) tambah modal Rp10.000.000 ke `bank`: jurnal `[{1201 debit 10_000_000}, {3101 credit 10_000_000}]`, `transaction_type='CAPITAL'`; (b) ambil pribadi Rp1.000.000 dari `kasToko`: `[{3201 debit 1_000_000}, {1102 credit 1_000_000}]`, `transaction_type='DRAWING'`; (c) setelah keduanya, `getMovements` semua akun REVENUE/EXPENSE bernilai nol (prive bukan beban); (d) idempotensi: kunci sama → `deduplicated:true`, hanya 1 jurnal; (e) `TransactionService.reverse` atas prive → status `REVERSED` dan `3201` net nol; (f) `TransactionService.list({type:'DRAWING'})` memuat 1 baris.
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi.** **Step 5: Jalankan** `npx vitest run tests/equity/equity.test.ts` → PASS.
- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat(equity): tambah modal dan ambil uang pribadi"`

**Verify:** `npx vitest run tests/equity/equity.test.ts`. **Impacts:** `tests/cash/transaction.create.test.ts`, `tests/cash/transaction.reverse-list.test.ts` (wajib, karena `TransactionService` berubah).

---

## T5.2 `AssetService` + penyusutan garis lurus 🔴

**Butuh:** T3.6 (paralel dengan T5.1)

**Files:**
- Create: `src/shared/schemas/asset.ts`, `src/main/services/asset.service.ts`
- Test: `tests/assets/asset.test.ts`

**Interfaces — Produces:**

```ts
export const RegisterAssetSchema = z.object({ name: z.string().trim().min(1), assetAccountId: z.string(), depreciationAccountId: z.string(),
  expenseAccountId: z.string(), acquisitionDate: IsoDateSchema, cost: RupiahPositiveSchema,
  residual: z.number().int().nonnegative().default(0), usefulLifeMonths: z.number().int().positive() });
export function monthlyDepreciation(cost: number, residual: number, lifeMonths: number, monthIndex: number): number;
// base = floor((cost - residual) / life); monthIndex === life-1 → (cost - residual) - base*(life-1); di luar 0..life-1 → 0
export interface AssetRow { id: string; name: string; acquisitionDate: IsoDate; cost: number; residual: number; usefulLifeMonths: number;
  accumulated: number; bookValue: number; status: 'ACTIVE'|'FULLY_DEPRECIATED'|'DISPOSED' }
export class AssetService {
  constructor(db: Database.Database, engine?: AccountingEngine)
  suggestAccounts(ctx: Ctx, assetAccountId: string): { depreciationAccountId: string | null; expenseAccountId: string | null }  // 1501→1502+6501, 1503→1504+6501
  register(ctx: Ctx, input: z.input<typeof RegisterAssetSchema>): AssetRow     // tidak membuat jurnal pembelian (dicatat lewat Uang Keluar "Beli peralatan" atau tagihan)
  list(ctx: Ctx): AssetRow[]
  runDepreciation(ctx: Ctx, periodKey: string): { posted: number; skippedLocked: boolean }
  runDepreciationUpTo(ctx: Ctx, periodKey: string): { posted: number; skippedLockedPeriods: string[] }
}
```

Aturan: `residual < cost` dan akun bertipe benar (aset ASSET, akumulasi ASSET bersaldo normal CREDIT, beban EXPENSE) → selain itu `VALIDATION_ERROR`. `monthIndex` = selisih bulan kalender antara bulan perolehan dan `periodKey` (bulan perolehan = indeks 0). `runDepreciation(periodKey)`: tiap aset `ACTIVE` dengan `0 <= index < life` dan belum ada `depreciation_records(asset_id, period_key)` → jurnal tanggal akhir bulan (`monthRange(periodKey).end`), `source_module='DEPRECIATION'`, **Debit** akun beban, **Kredit** akun akumulasi; INSERT `depreciation_records`; bila `index === life-1` → `status='FULLY_DEPRECIATED'`. Periode terkunci → lewati dan laporkan (`skippedLocked`), bukan melempar. `runDepreciationUpTo` mengulang tiap bulan dari bulan perolehan tertua sampai `periodKey`.

- [ ] **Step 1: Tes `tests/assets/asset.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { AssetService, monthlyDepreciation } from '@main/services/asset.service';
import { PeriodService } from '@main/services/accounting/period.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const svc = new AssetService(db);
  const reg = (over: Record<string, unknown> = {}) => svc.register(ctx, { name: 'Laptop', assetAccountId: acc['1501'], depreciationAccountId: acc['1502'],
    expenseAccountId: acc['6501'], acquisitionDate: '2026-01-15', cost: 12_000_000, residual: 0, usefulLifeMonths: 12, ...over });
  return { db, ctx, acc, svc, reg };
}

describe('monthlyDepreciation', () => {
  it('12jt / 0 / 12 bulan = 1jt per bulan', () => {
    for (let i = 0; i < 12; i++) expect(monthlyDepreciation(12_000_000, 0, 12, i)).toBe(1_000_000);
    expect(monthlyDepreciation(12_000_000, 0, 12, 12)).toBe(0);
  });
  it('sisa pembulatan masuk bulan terakhir; total = cost - residual', () => {
    const all = Array.from({ length: 7 }, (_, i) => monthlyDepreciation(10_000_000, 1_000_000, 7, i));
    expect(all).toEqual([1_285_714, 1_285_714, 1_285_714, 1_285_714, 1_285_714, 1_285_714, 1_285_716]);
    expect(all.reduce((a, b) => a + b, 0)).toBe(9_000_000);
  });
});
describe('AssetService', () => {
  it('suggestAccounts memetakan 1501 → 1502 + 6501', () => {
    const { ctx, acc, svc } = setup();
    expect(svc.suggestAccounts(ctx, acc['1501'])).toEqual({ depreciationAccountId: acc['1502'], expenseAccountId: acc['6501'] });
  });
  it('register menolak residual >= cost dan akun bertipe salah', () => {
    const { acc, reg } = setup();
    expectCode(() => reg({ residual: 12_000_000 }), 'VALIDATION_ERROR');
    expectCode(() => reg({ expenseAccountId: acc['4101'] }), 'VALIDATION_ERROR');
  });
  it('runDepreciation: jurnal Dr 6501 / Cr 1502 tanggal akhir bulan, idempoten', () => {
    const { db, ctx, svc, reg } = setup(); reg();
    expect(svc.runDepreciation(ctx, '2026-01')).toEqual({ posted: 1, skippedLocked: false });
    const j = db.prepare("SELECT je.journal_date, a.code, jl.debit, jl.credit FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id JOIN accounts a ON a.id = jl.account_id WHERE je.source_module='DEPRECIATION' ORDER BY jl.rowid").all();
    expect(j).toEqual([{ journal_date: '2026-01-31', code: '6501', debit: 1_000_000, credit: 0 }, { journal_date: '2026-01-31', code: '1502', debit: 0, credit: 1_000_000 }]);
    expect(svc.runDepreciation(ctx, '2026-01').posted).toBe(0);
  });
  it('runDepreciationUpTo menyusul bulan tertinggal dan menandai FULLY_DEPRECIATED di bulan terakhir', () => {
    const { ctx, svc, reg } = setup(); reg({ usefulLifeMonths: 3, cost: 3_000_000 });
    expect(svc.runDepreciationUpTo(ctx, '2026-03').posted).toBe(3);
    expect(svc.list(ctx)[0]).toMatchObject({ accumulated: 3_000_000, bookValue: 0, status: 'FULLY_DEPRECIATED' });
    expect(svc.runDepreciationUpTo(ctx, '2026-06').posted).toBe(0);
  });
  it('melewati periode terkunci dan melaporkannya', () => {
    const { db, ctx, svc, reg } = setup(); reg();
    new PeriodService(db).lock(ctx, '2026-02');
    const r = svc.runDepreciationUpTo(ctx, '2026-03');
    expect(r).toEqual({ posted: 2, skippedLockedPeriods: ['2026-02'] });
  });
  it('aset DISPOSED tidak disusutkan', () => {
    const { db, ctx, svc, reg } = setup(); const a = reg();
    db.prepare("UPDATE assets SET status='DISPOSED' WHERE id=?").run(a.id);
    expect(svc.runDepreciation(ctx, '2026-01').posted).toBe(0);
  });
});
```

Catatan kasus "periode terkunci": bulan Jan dan Mar terposting (2), Feb dilewati → `posted: 2`.

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** — `monthIndex = (y2-y1)*12 + (m2-m1)`; saldo `accumulated` = `SUM(depreciation_records.amount)`. Periode terkunci terdeteksi dengan `PeriodService.isLocked(ctx, end)` sebelum memposting.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(assets): AssetService dan penyusutan garis lurus"`

**Verify:** `npx vitest run tests/assets/asset.test.ts`. **Impacts:** —

---

## T5.3 Pelepasan aset 🟡

**Butuh:** T5.2

**Files:**
- Modify: `src/main/services/asset.service.ts`
- Test: `tests/assets/disposal.test.ts`

**Interfaces — Produces:**

```ts
export const DisposeAssetSchema = z.object({ assetId: z.string(), date: IsoDateSchema, proceeds: z.number().int().nonnegative(), financialAccountId: z.string().optional() });
// pada AssetService
dispose(ctx: Ctx, input: z.input<typeof DisposeAssetSchema>): { journalId: string; gainOrLoss: number }   // positif = untung, negatif = rugi
```

Aturan: aset harus `ACTIVE`/`FULLY_DEPRECIATED` (selain itu `INVALID_DOCUMENT_STATE`); `proceeds > 0` wajib `financialAccountId` (`VALIDATION_ERROR`). Sebelum menghitung, panggil `runDepreciationUpTo(ctx, bulan sebelum bulan pelepasan)` (tidak ada penyusutan pada bulan pelepasan). `book = cost − accumulated`. Jurnal (`source_module='DEPRECIATION'`, tanggal = `date`): **Debit** akun COA rekening = `proceeds` (bila > 0); **Debit** akun akumulasi = `accumulated` (bila > 0); **Debit 8201** = `book − proceeds` bila rugi; **Kredit** akun aset = `cost`; **Kredit 7201** = `proceeds − book` bila untung. Set `status='DISPOSED'`.

- [ ] **Step 1: Tes `tests/assets/disposal.test.ts`** — aset `cost 12_000_000`, `life 12`, perolehan `2026-01-10`, disusutkan Jan–Jun (akumulasi 6.000.000, nilai buku 6.000.000) lewat `runDepreciationUpTo('2026-06')`. Kasus: (a) lepas `2026-07-15` hasil Rp5.000.000 ke `bank` → rugi 1.000.000: baris `[{1201 d 5_000_000}, {1502 d 6_000_000}, {8201 d 1_000_000}, {1501 c 12_000_000}]`, `gainOrLoss = -1_000_000`; (b) hasil Rp7.000.000 → untung: `[{1201 d 7_000_000}, {1502 d 6_000_000}, {1501 c 12_000_000}, {7201 c 1_000_000}]`, `gainOrLoss = 1_000_000`; (c) hasil Rp6.000.000 → tanpa baris untung/rugi, `gainOrLoss = 0`; (d) dilepas lagi → `INVALID_DOCUMENT_STATE`; (e) hasil > 0 tanpa rekening → `VALIDATION_ERROR`; (f) neraca saldo seimbang setelah pelepasan (`LedgerService.getTrialBalance(...).balanced`); (g) pelepasan memicu penyusutan yang tertinggal: aset baru tanpa penyusutan, dilepas `2026-04-10` → tiga jurnal penyusutan (Jan–Mar) dibuat otomatis lebih dulu.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(assets): pelepasan aset dengan untung/rugi"`

**Verify:** `npx vitest run tests/assets/disposal.test.ts`. **Impacts:** `tests/assets/asset.test.ts` (karena `asset.service.ts` berubah).

---

## T5.4 `BudgetService` 🟡

**Butuh:** T3.6 (paralel dengan T5.1–T5.3)

**Files:**
- Create: `src/shared/schemas/budget.ts`, `src/main/services/budget.service.ts`
- Test: `tests/budget/budget.test.ts`

**Interfaces — Produces:**

```ts
export const SetBudgetSchema = z.object({ accountId: z.string(), periodKey: z.string().regex(/^\d{4}(-\d{2})?$/), amount: z.number().int().nonnegative() });
export type BudgetLevel = 'OK' | 'WARN' | 'OVER';
export interface BudgetRow { accountId: string; code: string; name: string; budget: number; actual: number; remaining: number; percent: number; level: BudgetLevel }
export class BudgetService {
  constructor(db: Database.Database)
  set(ctx: Ctx, input: z.input<typeof SetBudgetSchema>): void                   // upsert per (akun, periode); akun harus EXPENSE
  remove(ctx: Ctx, accountId: string, periodKey: string): void
  getBudgetVsActual(ctx: Ctx, periodKey: string): BudgetRow[]
}
```

Aturan: `periodKey` `YYYY-MM` = rentang `monthRange`; `YYYY` = 1 Jan–31 Des tahun itu. `actual = debit − kredit` akun beban pada rentang (`getMovements`). `level`: `actual >= budget` → `OVER`; `actual * 100 >= budget * 80` → `WARN`; selain itu `OK` (perbandingan bilangan bulat; tanpa pembulatan). `percent = Math.round(actual * 100 / budget)`; `budget = 0` dan `actual > 0` → `percent 100`, `level 'OVER'`. `remaining = max(0, budget − actual)`.

- [ ] **Step 1: Tes `tests/budget/budget.test.ts`** — anggaran akun `6301` Januari Rp2.000.000. Kasus dengan realisasi (jurnal MANUAL Dr 6301 Cr 1102 pada `2026-01-10`): 1.350.000 → `percent 68`, `level 'OK'`, `remaining 650_000`; 1.600.000 → `percent 80`, `WARN`; 1.999.999 → `WARN`; 2.000.000 → `percent 100`, `OVER`, `remaining 0`; 2.100.000 → `percent 105`, `OVER`. Lain: `set` dua kali pada periode sama menimpa nilai; anggaran tahunan `'2026'` menjumlah realisasi Jan–Des (dua jurnal Jan dan Jun); realisasi pada Februari tidak masuk periode `'2026-01'`; akun non-EXPENSE (`4101`) → `VALIDATION_ERROR`; `remove` menghapus baris.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** (`budgets(id, business_id, account_id, period_key, amount)`, UNIQUE `(business_id, account_id, period_key)` → `INSERT ... ON CONFLICT DO UPDATE`).
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(budget): BudgetService anggaran vs realisasi"`

**Verify:** `npx vitest run tests/budget/budget.test.ts`. **Impacts:** —

---

## T5.5 IPC domain T5 🟢

**Butuh:** T5.1, T5.3, T5.4

**Files:**
- Create: `src/shared/ipc/equity-assets.ts`, `src/main/ipc/equity-assets.ipc.ts`
- Modify: `src/shared/ipc/index.ts` (`...equityAssetsApi`), `src/main/services/container.ts` (`equity`, `assets`, `budget`), `src/main/index.ts`
- Test: `tests/assets/ipc.test.ts`

Kanal: `equity:injectCapital`, `equity:withdrawDrawings`, `asset:list`, `asset:suggestAccounts`, `asset:register`, `asset:runDepreciation` (`{ periodKey? }`; bawaan bulan berjalan lewat `todayLocal()`; memanggil `runDepreciationUpTo`), `asset:dispose`, `budget:set`, `budget:remove`, `budget:vsActual` (`{ periodKey }`).

- [ ] **Step 1: Tes** — `tests/assets/ipc.test.ts` (pola `fakeRegistrar`): setup → rekening kas → `equity:injectCapital` Rp10.000.000 → `asset:register` (laptop, cost 12.000.000) → `asset:runDepreciation {periodKey:'2026-03'}` mengembalikan `posted ≥ 1` → `budget:set` lalu `budget:vsActual` memuat baris; payload `equity:injectCapital` dengan `amount:-1` → `VALIDATION_ERROR`.
- [ ] **Step 2–4:** gagal → implementasi → PASS. **Step 5: Commit** — `git add -A && git commit -m "feat: kanal ipc modal, aset, anggaran"`

**Verify:** `npx vitest run tests/assets/ipc.test.ts`. **Impacts:** `tests/cash/ipc.test.ts` dan `tests/billing/ipc.test.ts` (karena `container.ts`/`index.ts` berubah) — jalankan sekali.

---

## T5.6 UI Aset & Anggaran + Modal/Prive 🟡

**Butuh:** T5.5

**Files:**
- Create: `src/renderer/src/lib/budget.ts`, `lib/asset-form.ts`, `pages/AssetsPage.tsx`, `pages/CashPage.tsx`, `components/cash/EquityModal.tsx`
- Modify: `src/renderer/src/App.tsx` (halaman `assets` dan `cash`)
- Test: `tests/renderer/budget-ui.test.ts`

**Interfaces — Produces:**

```ts
// lib/budget.ts
export function budgetLabel(level: 'OK' | 'WARN' | 'OVER'): string;       // 'Aman' | 'Hampir habis' | 'Melebihi anggaran'
export function budgetColor(level: 'OK' | 'WARN' | 'OVER'): 'success' | 'warning' | 'error';
// lib/asset-form.ts
export function validateAsset(d: { name: string; cost: number; residual: number; usefulLifeMonths: number }): Record<string, string>;
// name kosong → name:'Isi nama aset.'; cost<=0 → cost:'Isi harga beli lebih dari 0.'; residual>=cost → residual:'Nilai sisa harus lebih kecil dari harga beli.'; umur<=0 → usefulLifeMonths:'Isi umur pakai (bulan).'
```

`CashPage` ("Kas & Rekening"): daftar rekening dengan saldo (`financialAccount:list`), tombol **Tambah rekening**, **Tambah Modal**, **Ambil Uang Pribadi** (membuka `EquityModal`: jumlah → dari/ke rekening → catatan, gaya sama dengan modal catat uang; teks penenang untuk prive: "Uang pribadi tidak dihitung sebagai biaya usaha."). `AssetsPage` ("Aset & Anggaran"): dua tab. Tab Aset: daftar dengan nilai buku, tombol **Hitung penyusutan sampai bulan ini** (`asset:runDepreciation`), form **Tambah aset** (akun disarankan otomatis lewat `asset:suggestAccounts`), aksi **Jual/lepas aset**. Tab Anggaran: tabel biaya per kategori dengan batang progres (warna `budgetColor` **dan** teks `budgetLabel`, bukan warna saja), isian anggaran inline.

- [ ] **Step 1: Tes `tests/renderer/budget-ui.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { budgetColor, budgetLabel } from '@renderer/lib/budget';
import { validateAsset } from '@renderer/lib/asset-form';

describe('budget ui', () => {
  it('label dan warna per level', () => {
    expect(budgetLabel('OK')).toBe('Aman'); expect(budgetLabel('WARN')).toBe('Hampir habis'); expect(budgetLabel('OVER')).toBe('Melebihi anggaran');
    expect(budgetColor('OVER')).toBe('error');
  });
  it('validateAsset', () => {
    expect(validateAsset({ name: '', cost: 0, residual: 0, usefulLifeMonths: 0 })).toEqual({
      name: 'Isi nama aset.', cost: 'Isi harga beli lebih dari 0.', usefulLifeMonths: 'Isi umur pakai (bulan).' });
    expect(validateAsset({ name: 'Laptop', cost: 1000, residual: 1000, usefulLifeMonths: 12 })).toEqual({ residual: 'Nilai sisa harus lebih kecil dari harga beli.' });
    expect(validateAsset({ name: 'Laptop', cost: 1000, residual: 0, usefulLifeMonths: 12 })).toEqual({});
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(ui): halaman kas, aset, anggaran"`

**Verify:** `npx vitest run tests/renderer/budget-ui.test.ts`. **Impacts:** `tests/renderer/app-shell.test.tsx` (karena `App.tsx` berubah) — jalankan sekali.

**Gate T5:** INDEX §8 baris T5.
