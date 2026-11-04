# T6 — Laporan Keuangan, Tutup Buku & Ekspor

Konteks wajib: INDEX bagian 1–5. Tes di `tests/reports/`. Semua angka laporan berasal dari `getMovements` (T2.4) — dilarang menghitung dari tabel `transactions`/`invoices`/`bills`. Laporan menghitung jurnal berstatus `POSTED` **dan** `REVERSED` (INDEX D-2); pasangan asli+pembalik net nol.

Konvensi laporan (dipakai semua task fase ini):

```ts
// src/main/services/reporting/types.ts (dibuat di T6.1)
export interface ReportLine { accountId: string; code: string; name: string; amount: number }   // tampilan positif
export interface Section { lines: ReportLine[]; total: number }                                    // baris bernilai nol dihilangkan
```

---

## T6.1 Laba Rugi + util periode bersama 🔴

**Butuh:** T3.6

**Files:**
- Create: `src/shared/period.ts`, `src/main/services/reporting/types.ts`, `src/main/services/reporting/classification.ts`, `src/main/services/reporting/profit-loss.service.ts`
- Create: `tests/helpers/post.ts`
- Test: `tests/reports/period.test.ts`, `tests/reports/profit-loss.test.ts`

**Interfaces — Produces:**

```ts
// shared/period.ts (murni, dipakai main dan renderer)
export type Preset = 'hari' | 'minggu' | 'bulan' | 'bulan-lalu' | 'tahun' | 'tahun-lalu';
export function addDays(date: IsoDate, n: number): IsoDate;
export function fiscalYearRange(fiscalYear: number, startMonth: number): { from: IsoDate; to: IsoDate };
export function fiscalYearOf(dateOrPeriodKey: string, startMonth: number): number;     // bulan >= startMonth ? tahun : tahun-1
export function presetRange(preset: Preset, today: IsoDate, startMonth: number): { from: IsoDate; to: IsoDate };   // minggu = Senin–Minggu; tahun = tahun buku
export function previousRange(preset: 'hari'|'minggu'|'bulan'|'tahun', today: IsoDate, startMonth: number): { from: IsoDate; to: IsoDate };
// classification.ts
export function classifyProfitLoss(code: string): 'REVENUE'|'COGS'|'OPEX'|'OTHER_INCOME'|'OTHER_EXPENSE';   // digit pertama 4,5,6,7,8
export function classifyBalanceSheet(code: string, type: AccountType): 'CURRENT_ASSET'|'FIXED_ASSET'|'CURRENT_LIABILITY'|'LONG_TERM_LIABILITY'|'EQUITY';
// ASSET kode berawalan '15' → FIXED_ASSET (termasuk akumulasi 1502/1504), lainnya CURRENT_ASSET; LIABILITY berawalan '22' → LONG_TERM, lainnya CURRENT
// profit-loss.service.ts
export interface ProfitLoss { from: IsoDate; to: IsoDate; revenue: Section; cogs: Section; grossProfit: number; opex: Section;
  operatingProfit: number; otherIncome: Section; otherExpense: Section; netProfit: number }
export class ProfitLossService { constructor(db: Database.Database); getProfitAndLoss(ctx: Ctx, from: IsoDate, to: IsoDate): ProfitLoss }
// tests/helpers/post.ts
export function makePoster(db: Database.Database, ctx: Ctx, acc: Record<string, string>):
  (date: IsoDate, lines: [code: string, debit: number, credit: number][], source?: SourceModule) => PostedJournal;
```

Rumus (PRD §4.10): Pendapatan − HPP = Laba Kotor; Laba Kotor − Beban Operasional = Laba Operasional; + Pendapatan Lain − Beban Lain = Laba Bersih. Pendapatan = `kredit − debit`; beban = `debit − kredit`. Jurnal bersumber `CLOSING` dikecualikan (`excludeSources: ['CLOSING']`). Hanya akun bertipe REVENUE/EXPENSE yang masuk. Prive (3201) dan modal tidak pernah muncul.

- [ ] **Step 1: Tes periode** — `tests/reports/period.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { addDays, fiscalYearOf, fiscalYearRange, presetRange, previousRange } from '@shared/period';

describe('period', () => {
  it('addDays melewati batas bulan dan tahun', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('fiscalYearRange dan fiscalYearOf', () => {
    expect(fiscalYearRange(2026, 1)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(fiscalYearRange(2026, 7)).toEqual({ from: '2026-07-01', to: '2027-06-30' });
    expect(fiscalYearOf('2027-03', 7)).toBe(2026);
    expect(fiscalYearOf('2026-11-04', 7)).toBe(2026);
    expect(fiscalYearOf('2026-11-04', 1)).toBe(2026);
  });
  it('presetRange untuk 2026-11-04 (Rabu)', () => {
    expect(presetRange('hari', '2026-11-04', 1)).toEqual({ from: '2026-11-04', to: '2026-11-04' });
    expect(presetRange('minggu', '2026-11-04', 1)).toEqual({ from: '2026-11-02', to: '2026-11-08' });
    expect(presetRange('bulan', '2026-11-04', 1)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(presetRange('bulan-lalu', '2026-11-04', 1)).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(presetRange('tahun', '2026-11-04', 1)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(presetRange('tahun', '2026-11-04', 7)).toEqual({ from: '2026-07-01', to: '2027-06-30' });
    expect(presetRange('tahun', '2026-03-10', 7)).toEqual({ from: '2025-07-01', to: '2026-06-30' });
    expect(presetRange('tahun-lalu', '2026-11-04', 7)).toEqual({ from: '2025-07-01', to: '2026-06-30' });
  });
  it('previousRange', () => {
    expect(previousRange('hari', '2026-11-04', 1)).toEqual({ from: '2026-11-03', to: '2026-11-03' });
    expect(previousRange('minggu', '2026-11-04', 1)).toEqual({ from: '2026-10-26', to: '2026-11-01' });
    expect(previousRange('bulan', '2026-03-31', 1)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(previousRange('tahun', '2026-11-04', 1)).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  });
});
```

- [ ] **Step 2: Tes laba rugi** — `tests/reports/profit-loss.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { ProfitLossService } from '@main/services/reporting/profit-loss.service';
import { ReversalService } from '@main/services/accounting/reversal.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
  post('2026-01-02', [['1201', 20_000_000, 0], ['3101', 0, 20_000_000]]);   // modal (bukan pendapatan)
  post('2026-01-05', [['1102', 7_000_000, 0], ['4101', 0, 7_000_000]]);
  post('2026-01-06', [['1301', 3_000_000, 0], ['4201', 0, 3_000_000]]);
  post('2026-01-07', [['5101', 4_000_000, 0], ['1201', 0, 4_000_000]]);
  post('2026-01-08', [['6301', 1_500_000, 0], ['1102', 0, 1_500_000]]);
  post('2026-01-09', [['6201', 500_000, 0], ['1102', 0, 500_000]]);
  post('2026-01-10', [['1201', 100_000, 0], ['7101', 0, 100_000]]);
  post('2026-01-11', [['8101', 50_000, 0], ['1201', 0, 50_000]]);
  post('2026-01-12', [['3201', 700_000, 0], ['1102', 0, 700_000]]);          // prive (bukan beban)
  return { db, ctx, acc, post, svc: new ProfitLossService(db) };
}

describe('ProfitLossService', () => {
  it('menghitung laba kotor, operasional, dan bersih sesuai rumus', () => {
    const { ctx, svc } = setup();
    const r = svc.getProfitAndLoss(ctx, '2026-01-01', '2026-01-31');
    expect(r.revenue.total).toBe(10_000_000);
    expect(r.cogs.total).toBe(4_000_000);
    expect(r.grossProfit).toBe(6_000_000);
    expect(r.opex.total).toBe(2_000_000);
    expect(r.operatingProfit).toBe(4_000_000);
    expect(r.otherIncome.total).toBe(100_000);
    expect(r.otherExpense.total).toBe(50_000);
    expect(r.netProfit).toBe(4_050_000);
  });
  it('prive dan modal tidak muncul di laporan', () => {
    const { ctx, svc } = setup();
    const r = svc.getProfitAndLoss(ctx, '2026-01-01', '2026-01-31');
    const codes = [...r.revenue.lines, ...r.cogs.lines, ...r.opex.lines, ...r.otherIncome.lines, ...r.otherExpense.lines].map((l) => l.code);
    expect(codes).not.toContain('3201'); expect(codes).not.toContain('3101');
  });
  it('rincian per akun tersortir kode dan baris nol dihilangkan', () => {
    const { ctx, svc } = setup();
    expect(svc.getProfitAndLoss(ctx, '2026-01-01', '2026-01-31').revenue.lines.map((l) => [l.code, l.amount])).toEqual([['4101', 7_000_000], ['4201', 3_000_000]]);
  });
  it('rentang tanggal memotong data dan jurnal yang dibalik net nol', () => {
    const { db, ctx, post, svc } = setup();
    expect(svc.getProfitAndLoss(ctx, '2026-02-01', '2026-02-28').netProfit).toBe(0);
    const extra = post('2026-02-10', [['1102', 900_000, 0], ['4101', 0, 900_000]]);
    expect(svc.getProfitAndLoss(ctx, '2026-02-01', '2026-02-28').netProfit).toBe(900_000);
    new ReversalService(db).reverseJournalEntry(ctx, extra.id, 'salah', '2026-02-11');
    expect(svc.getProfitAndLoss(ctx, '2026-02-01', '2026-02-28').netProfit).toBe(0);
  });
  it('jurnal CLOSING tidak mengubah laba rugi tahun yang ditutup', () => {
    const { ctx, acc, post, svc } = setup();
    post('2026-12-31', [['4101', 7_000_000, 0], ['3301', 0, 7_000_000]], 'CLOSING');
    expect(svc.getProfitAndLoss(ctx, '2026-01-01', '2026-12-31').revenue.total).toBe(10_000_000);
    void acc;
  });
});
```

- [ ] **Step 3: `tests/helpers/post.ts`**

```ts
import type Database from 'better-sqlite3';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import type { Ctx, IsoDate, PostedJournal, SourceModule } from '@shared/types';

export function makePoster(db: Database.Database, ctx: Ctx, acc: Record<string, string>) {
  const engine = new AccountingEngine(db);
  return (date: IsoDate, lines: [code: string, debit: number, credit: number][], source: SourceModule = 'MANUAL'): PostedJournal =>
    engine.post({ businessId: ctx.businessId, date, description: 'uji', sourceModule: source, createdBy: ctx.userId },
      lines.map(([c, d, k]) => ({ accountId: acc[c], debit: d, credit: k })));
}
```

- [ ] **Step 4: Jalankan, gagal.** **Step 5: Implementasi.** `shared/period.ts` memakai `Date.UTC` murni (tanpa `Date.now`); `addDays` = `new Date(Date.UTC(y, m-1, d+n)).toISOString().slice(0,10)`; `presetRange('minggu')`: `dow = (new Date(today+'T00:00:00Z').getUTCDay() + 6) % 7`, Senin = `addDays(today, -dow)`, Minggu = `+6`. `fiscalYearRange(Y, s)`: dari `Y-s-01` sampai hari terakhir bulan `s-1` (`s=1` → `Y-12-31`). `ProfitLossService` = `getMovements(db, ctx.businessId, from, to, { excludeSources: ['CLOSING'] })` lalu kelompokkan.
- [ ] **Step 6: Jalankan** `npx vitest run tests/reports/period.test.ts tests/reports/profit-loss.test.ts` → PASS.
- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat(reports): laba rugi dan util periode"`

**Verify:** `npx vitest run tests/reports/period.test.ts tests/reports/profit-loss.test.ts`. **Impacts:** —

---

## T6.2 Neraca 🔴

**Butuh:** T6.1 (paralel dengan T6.3)

**Files:**
- Create: `src/main/services/reporting/balance-sheet.service.ts`
- Test: `tests/reports/balance-sheet.test.ts`

**Interfaces — Produces:**

```ts
export interface BalanceSheet { asOf: IsoDate; currentAssets: Section; fixedAssets: Section; totalAssets: number;
  currentLiabilities: Section; longTermLiabilities: Section; totalLiabilities: number;
  equity: Section; totalEquity: number; balanced: boolean }   // balanced = totalAssets === totalLiabilities + totalEquity
export class BalanceSheetService { constructor(db: Database.Database); getBalanceSheet(ctx: Ctx, asOf: IsoDate): BalanceSheet }
```

Aturan: saldo kumulatif sejak awal sampai `asOf` (semua jurnal termasuk `CLOSING`). Aset: `debit − kredit` (akun kontra seperti 1502 menjadi negatif). Liabilitas dan ekuitas: `kredit − debit` (Prive 3201 menjadi negatif). Bagian ekuitas ditambah satu baris `Laba tahun berjalan` (`code: '—'`, `accountId: ''`) = jumlah bersih seluruh akun REVENUE dikurangi EXPENSE sampai `asOf` (setelah tutup buku nilainya nol karena jurnal penutup menolkan akun-akun itu). INV-4 harus selalu `balanced === true`.

- [ ] **Step 1: Tes `tests/reports/balance-sheet.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { BalanceSheetService } from '@main/services/reporting/balance-sheet.service';
import { ReversalService } from '@main/services/accounting/reversal.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
  post('2026-01-02', [['1201', 20_000_000, 0], ['3101', 0, 20_000_000]]);
  post('2026-01-05', [['1102', 5_000_000, 0], ['4101', 0, 5_000_000]]);
  post('2026-01-06', [['1301', 3_000_000, 0], ['4201', 0, 3_000_000]]);
  post('2026-01-08', [['6301', 1_000_000, 0], ['1102', 0, 1_000_000]]);
  post('2026-01-09', [['1501', 12_000_000, 0], ['1201', 0, 12_000_000]]);
  post('2026-01-20', [['3201', 500_000, 0], ['1102', 0, 500_000]]);
  post('2026-01-22', [['2101', 0, 2_000_000], ['5101', 2_000_000, 0]]);
  post('2026-01-31', [['6501', 1_000_000, 0], ['1502', 0, 1_000_000]]);
  return { db, ctx, acc, post, svc: new BalanceSheetService(db) };
}

describe('BalanceSheetService', () => {
  it('INV-4: Aset = Liabilitas + Ekuitas pada 31 Jan 2026', () => {
    const { ctx, svc } = setup(); const r = svc.getBalanceSheet(ctx, '2026-01-31');
    expect(r.currentAssets.total).toBe(14_500_000);   // kas 3.500.000 + bank 8.000.000 + piutang 3.000.000
    expect(r.fixedAssets.total).toBe(11_000_000);     // peralatan 12.000.000 - akumulasi 1.000.000
    expect(r.totalAssets).toBe(25_500_000);
    expect(r.totalLiabilities).toBe(2_000_000);
    expect(r.totalEquity).toBe(23_500_000);           // modal 20.000.000 - prive 500.000 + laba berjalan 4.000.000
    expect(r.balanced).toBe(true);
  });
  it('rincian ekuitas memuat modal, prive negatif, dan laba tahun berjalan', () => {
    const { ctx, svc } = setup();
    const lines = svc.getBalanceSheet(ctx, '2026-01-31').equity.lines.map((l) => [l.name, l.amount]);
    expect(lines).toContainEqual(['Modal Pemilik', 20_000_000]);
    expect(lines).toContainEqual(['Penarikan Pribadi (Prive)', -500_000]);
    expect(lines).toContainEqual(['Laba tahun berjalan', 4_000_000]);
  });
  it('seimbang pada tanggal-tanggal lain dan setelah pembalikan', () => {
    const { db, ctx, post, svc } = setup();
    expect(svc.getBalanceSheet(ctx, '2026-01-04')).toMatchObject({ totalAssets: 20_000_000, totalEquity: 20_000_000, balanced: true });
    const j = post('2026-02-03', [['1102', 100_000, 0], ['4101', 0, 100_000]]);
    new ReversalService(db).reverseJournalEntry(ctx, j.id, 'salah', '2026-02-04');
    expect(svc.getBalanceSheet(ctx, '2026-02-28').balanced).toBe(true);
    expect(svc.getBalanceSheet(ctx, '2026-02-28').totalAssets).toBe(25_500_000);
  });
  it('liabilitas jangka panjang (22xx) dipisah dari lancar', () => {
    const { ctx, post, svc } = setup();
    post('2026-02-01', [['1201', 1_000_000, 0], ['2201', 0, 1_000_000]]);
    const r = svc.getBalanceSheet(ctx, '2026-02-28');
    expect(r.longTermLiabilities.total).toBe(1_000_000);
    expect(r.currentLiabilities.total).toBe(2_000_000);
    expect(r.balanced).toBe(true);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** dengan `getMovements(db, ctx.businessId, null, asOf)` + `classifyBalanceSheet`. **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(reports): neraca dengan laba tahun berjalan"`

**Verify:** `npx vitest run tests/reports/balance-sheet.test.ts`. **Impacts:** —

---

## T6.3 Arus Kas metode langsung 🔴

**Butuh:** T6.1 (paralel dengan T6.2)

**Files:**
- Create: `src/main/services/reporting/cash-flow.service.ts`
- Test: `tests/reports/cash-flow.test.ts`

**Interfaces — Produces:**

```ts
export interface CashFlowLine { label: string; amount: number }                 // label = nama akun lawan; amount bertanda (+ masuk, − keluar)
export interface CashFlow { from: IsoDate; to: IsoDate; openingCash: number;
  operating: { lines: CashFlowLine[]; total: number }; investing: { lines: CashFlowLine[]; total: number };
  financing: { lines: CashFlowLine[]; total: number }; netChange: number; closingCash: number; reconciles: boolean }
export class CashFlowService { constructor(db: Database.Database); getCashFlow(ctx: Ctx, from: IsoDate, to: IsoDate): CashFlow }
```

Algoritma (ARCHITECTURE §3): akun kas = seluruh akun COA yang tertaut ke `financial_accounts`. Untuk tiap jurnal (`COUNTED_JOURNAL`, tanggal dalam `[from, to]`) yang punya baris pada akun kas **dan** bukan jurnal saldo awal (`journal_entries.transaction_id` ∈ transaksi bertipe `OPENING_BALANCE`): jika tidak ada baris non-kas (transfer kas↔kas) lewati; selain itu tiap baris non-kas berkontribusi `kredit − debit` ke arus kas, dikelompokkan ke `cash_flow_activity` akun itu (`NONE` → jatuh ke `OPERATING`) dan label = nama akun. Jumlah kontribusi tepat sama dengan perubahan kas jurnal itu. `openingCash` = mutasi kas sebelum `from` + mutasi kas jurnal saldo awal yang jatuh di dalam rentang; `closingCash` = mutasi kas sejak awal sampai `to`; `reconciles = openingCash + netChange === closingCash`. Lini dengan label sama dalam satu aktivitas dijumlahkan; urut kode akun.

- [ ] **Step 1: Tes `tests/reports/cash-flow.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { CashFlowService } from '@main/services/reporting/cash-flow.service';
import { OpeningBalanceService } from '@main/services/opening-balance.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makeCashBank } from '../helpers/fixtures';
import { makePoster } from '../helpers/post';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); makeCashBank(db, ctx); const post = makePoster(db, ctx, acc);
  new OpeningBalanceService(db).post(ctx, { date: '2026-01-01',
    assets: [{ accountId: acc['1102'], amount: 5_000_000 }, { accountId: acc['1201'], amount: 20_000_000 }],
    liabilities: [{ accountId: acc['2101'], amount: 3_000_000 }], equity: [{ accountId: acc['3101'], amount: 22_000_000 }] });
  post('2026-01-05', [['1102', 1_000_000, 0], ['4101', 0, 1_000_000]]);                 // penjualan tunai  → OPERATING +1.000.000
  post('2026-01-06', [['1501', 5_000_000, 0], ['1102', 0, 5_000_000]]);                 // beli laptop tunai → INVESTING −5.000.000
  post('2026-01-07', [['1201', 10_000_000, 0], ['3101', 0, 10_000_000]]);               // setor modal      → FINANCING +10.000.000
  post('2026-01-08', [['3201', 1_000_000, 0], ['1102', 0, 1_000_000]]);                 // prive            → FINANCING −1.000.000
  post('2026-01-09', [['1102', 2_000_000, 0], ['1201', 0, 2_000_000]]);                 // transfer bank→kas → diabaikan
  post('2026-01-31', [['6501', 100_000, 0], ['1502', 0, 100_000]]);                     // penyusutan (non-kas) → diabaikan
  return { db, ctx, acc, post, svc: new CashFlowService(db) };
}

describe('CashFlowService', () => {
  it('memisahkan operasi, investasi, pendanaan dan menutup ke saldo kas', () => {
    const { ctx, svc } = setup(); const r = svc.getCashFlow(ctx, '2026-01-01', '2026-01-31');
    expect(r.openingCash).toBe(25_000_000);
    expect(r.operating.total).toBe(1_000_000);
    expect(r.investing.total).toBe(-5_000_000);
    expect(r.financing.total).toBe(9_000_000);
    expect(r.netChange).toBe(5_000_000);
    expect(r.closingCash).toBe(30_000_000);
    expect(r.reconciles).toBe(true);
  });
  it('transfer antar rekening dan penyusutan tidak muncul', () => {
    const { ctx, svc } = setup(); const r = svc.getCashFlow(ctx, '2026-01-01', '2026-01-31');
    const labels = [...r.operating.lines, ...r.investing.lines, ...r.financing.lines].map((l) => l.label);
    expect(labels).not.toContain('Akumulasi Penyusutan Peralatan');
    expect(labels).toContain('Penarikan Pribadi (Prive)');
    expect(r.financing.lines.find((l) => l.label === 'Penarikan Pribadi (Prive)')!.amount).toBe(-1_000_000);
  });
  it('periode tanpa aktivitas: saldo awal = saldo akhir', () => {
    const { ctx, svc } = setup(); const r = svc.getCashFlow(ctx, '2026-02-01', '2026-02-28');
    expect(r).toMatchObject({ openingCash: 30_000_000, netChange: 0, closingCash: 30_000_000, reconciles: true });
  });
  it('penjualan campuran tunai + piutang hanya menghitung bagian kas', () => {
    const { ctx, post, svc } = setup();
    post('2026-02-05', [['1102', 600_000, 0], ['1301', 400_000, 0], ['4101', 0, 1_000_000]]);
    const r = svc.getCashFlow(ctx, '2026-02-01', '2026-02-28');
    expect(r.operating.total).toBe(600_000);
    expect(r.reconciles).toBe(true);
  });
  it('pelepasan aset: seluruh kontribusi berklasifikasi INVESTING', () => {
    const { ctx, post, svc } = setup();
    post('2026-03-10', [['1201', 5_000_000, 0], ['1502', 6_000_000, 0], ['8201', 1_000_000, 0], ['1501', 0, 12_000_000]]);
    const r = svc.getCashFlow(ctx, '2026-03-01', '2026-03-31');
    expect(r.investing.total).toBe(5_000_000);
    expect(r.operating.total).toBe(0);
    expect(r.reconciles).toBe(true);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** — ambil `cashAccountIds` dari `SELECT account_id FROM financial_accounts WHERE business_id=?`; tarik semua baris jurnal terhitung dalam rentang dengan satu query yang menyertakan `je.id`, `jl.account_id`, `jl.debit`, `jl.credit`, `a.name`, `a.code`, `a.cash_flow_activity`, `t.transaction_type`; kelompokkan per `je.id` di JavaScript.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(reports): arus kas metode langsung"`

**Verify:** `npx vitest run tests/reports/cash-flow.test.ts`. **Impacts:** —

---

## T6.4 Tutup buku tahunan 🔴

**Butuh:** T6.2

**Files:**
- Create: `src/main/services/accounting/fiscal-closing.service.ts`
- Modify: `src/main/services/accounting/period.service.ts` (`unlock` menolak tahun buku yang sudah ditutup)
- Test: `tests/reports/fiscal-closing.test.ts`

**Interfaces — Produces:**

```ts
export interface FiscalClosingRow { fiscalYear: number; closedAt: string; retainedEarningsAmount: number; closingJournalId: string }
export class FiscalClosingService {
  constructor(db: Database.Database, engine?: AccountingEngine, periods?: PeriodService)
  closeFiscalYear(ctx: Ctx, fiscalYear: number): { closingJournalId: string; retainedEarningsAmount: number }   // laba (+) / rugi (−)
  list(ctx: Ctx): FiscalClosingRow[]
}
```

Aturan (ARCHITECTURE §6): rentang = `fiscalYearRange(fiscalYear, business.fiscal_year_start)`. Saldo akun REVENUE/EXPENSE dalam rentang (kecuali sumber `CLOSING`) ditutup dengan satu jurnal bertanggal akhir rentang, `source_module='CLOSING'`: akun pendapatan bersaldo kredit → **Debit** akun itu; akun beban bersaldo debit → **Kredit** akun itu; selisih ke **3301**: laba → Kredit 3301, rugi → Debit 3301. Tahun yang sudah ditutup → `INVALID_DOCUMENT_STATE`; tidak ada saldo laba rugi → `VALIDATION_ERROR`. Setelah posting: INSERT `fiscal_year_closings`, kunci semua periode bulanan dalam rentang (`PeriodService.lock`), `writeAudit('LOCK_PERIOD','FISCAL_YEAR')`. `PeriodService.unlock` untuk periode yang tahun bukunya ada di `fiscal_year_closings` (pakai `fiscalYearOf(periodKey, startMonth)`) → `PERIOD_LOCKED` ("Tahun buku sudah ditutup").

- [ ] **Step 1: Tes `tests/reports/fiscal-closing.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { FiscalClosingService } from '@main/services/accounting/fiscal-closing.service';
import { PeriodService } from '@main/services/accounting/period.service';
import { ProfitLossService } from '@main/services/reporting/profit-loss.service';
import { BalanceSheetService } from '@main/services/reporting/balance-sheet.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
  post('2026-01-02', [['1201', 20_000_000, 0], ['3101', 0, 20_000_000]]);
  post('2026-03-05', [['1102', 8_000_000, 0], ['4101', 0, 8_000_000]]);
  post('2026-06-08', [['6301', 1_000_000, 0], ['1102', 0, 1_000_000]]);
  post('2026-09-09', [['5101', 3_000_000, 0], ['1201', 0, 3_000_000]]);
  return { db, ctx, acc, post, svc: new FiscalClosingService(db) };
}

describe('FiscalClosingService', () => {
  it('menutup laba Rp4.000.000 ke Laba Ditahan, jurnal penutup seimbang', () => {
    const { db, ctx, acc, svc } = setup();
    const r = svc.closeFiscalYear(ctx, 2026);
    expect(r.retainedEarningsAmount).toBe(4_000_000);
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY a.code').all(r.closingJournalId);
    expect(lines).toEqual([{ code: '3301', debit: 0, credit: 4_000_000 }, { code: '4101', debit: 8_000_000, credit: 0 },
      { code: '5101', debit: 0, credit: 3_000_000 }, { code: '6301', debit: 0, credit: 1_000_000 }]);
    expect(db.prepare('SELECT journal_date FROM journal_entries WHERE id=?').pluck().get(r.closingJournalId)).toBe('2026-12-31');
    void acc;
  });
  it('laba rugi 2026 tetap utuh, neraca menunjukkan Laba Ditahan dan tetap seimbang', () => {
    const { db, ctx, svc } = setup(); svc.closeFiscalYear(ctx, 2026);
    expect(new ProfitLossService(db).getProfitAndLoss(ctx, '2026-01-01', '2026-12-31').netProfit).toBe(4_000_000);
    const bs = new BalanceSheetService(db).getBalanceSheet(ctx, '2026-12-31');
    expect(bs.equity.lines.find((l) => l.code === '3301')!.amount).toBe(4_000_000);
    expect(bs.equity.lines.find((l) => l.name === 'Laba tahun berjalan')?.amount ?? 0).toBe(0);
    expect(bs.balanced).toBe(true);
  });
  it('mengunci seluruh periode tahun itu; unlock ditolak; tahun berikutnya bebas', () => {
    const { db, ctx, post, svc } = setup(); svc.closeFiscalYear(ctx, 2026);
    expectCode(() => post('2026-05-01', [['1102', 1, 0], ['4101', 0, 1]]), 'PERIOD_LOCKED');
    expectCode(() => new PeriodService(db).unlock(ctx, '2026-01'), 'PERIOD_LOCKED');
    expect(() => post('2027-01-05', [['1102', 1, 0], ['4101', 0, 1]])).not.toThrow();
    expect(svc.list(ctx)).toHaveLength(1);
  });
  it('menolak tutup ganda dan tahun tanpa saldo laba rugi', () => {
    const { ctx, svc } = setup(); svc.closeFiscalYear(ctx, 2026);
    expectCode(() => svc.closeFiscalYear(ctx, 2026), 'INVALID_DOCUMENT_STATE');
    expectCode(() => svc.closeFiscalYear(ctx, 2030), 'VALIDATION_ERROR');
  });
  it('tahun rugi: Debit Laba Ditahan', () => {
    const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
    post('2026-02-01', [['6301', 500_000, 0], ['1102', 0, 500_000]]);
    const r = new FiscalClosingService(db).closeFiscalYear(ctx, 2026);
    expect(r.retainedEarningsAmount).toBe(-500_000);
    expect(db.prepare("SELECT debit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? AND a.code = '3301'").pluck().get(r.closingJournalId)).toBe(500_000);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** — tambah `fiscalYearOf`/`fiscalYearRange` dari `@shared/period`; di `PeriodService.unlock` baca `fiscal_year_start` dan cek `fiscal_year_closings`.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(accounting): tutup buku tahunan dan penguncian periode"`

**Verify:** `npx vitest run tests/reports/fiscal-closing.test.ts`. **Impacts:** `tests/accounting/period.service.test.ts` (karena `PeriodService.unlock` berubah) — jalankan sekali.

---

## T6.5 Ekspor Excel 🟡

**Butuh:** T6.3 (dan T4.5, T5.4, T2.4 untuk adaptor)

**Files:**
- Create: `src/main/services/export/table.ts`, `src/main/services/export/report-tables.ts`, `src/main/services/export/xlsx.exporter.ts`
- Test: `tests/reports/export-xlsx.test.ts`

**Interfaces — Produces:**

```ts
// table.ts — bentuk generik yang dipakai Excel dan PDF
export interface TableRow { key?: string; cells: (string | number | null)[]; kind?: 'section' | 'line' | 'total';
  formula?: { col: number; expr: string } }       // expr memakai {key} → alamat sel kolom `col` pada baris ber-key itu, mis. '{rev}-{cogs}'
export interface ExportTable { title: string; businessName: string; periodLabel: string; columns: { header: string; width?: number; money?: boolean }[]; rows: TableRow[] }
// report-tables.ts — adaptor murni, tanpa DB
export function profitLossToTable(r: ProfitLoss, businessName: string): ExportTable;
export function balanceSheetToTable(r: BalanceSheet, businessName: string): ExportTable;
export function cashFlowToTable(r: CashFlow, businessName: string): ExportTable;
export function agingToTable(r: AgingReport, title: string, businessName: string): ExportTable;
export function budgetToTable(rows: BudgetRow[], periodKey: string, businessName: string): ExportTable;
export function trialBalanceToTable(r: TrialBalance, businessName: string): ExportTable;
export function ledgerToTable(r: LedgerResult, from: IsoDate, to: IsoDate, businessName: string): ExportTable;
// xlsx.exporter.ts
export async function toXlsx(table: ExportTable): Promise<Buffer>;
```

Aturan `toXlsx` (ExcelJS): satu sheet bernama `title` (maks 31 karakter); baris 1 = nama usaha (tebal), baris 2 = judul, baris 3 = periode, baris 5 = header kolom (latar navy `#0F172A`, teks putih); kolom `money` berformat `#,##0;[Red]-#,##0` dan rata kanan; `kind:'section'` tebal; `kind:'total'` tebal dengan garis atas. Sel dengan `formula` ditulis sebagai `{ formula, result }` (hasil = nilai `cells[col]` bertipe number) — Excel menghitung ulang saat dibuka. Baris `total` pada P&L: `Laba Kotor` = `{rev}-{cogs}`, `Laba Operasional` = `{gross}-{opex}`, `Laba Bersih` = `{op}+{oi}-{oe}`; total seksi = `SUM` rentang baris `line` dalam seksi (adaptor menyusun `expr` memakai key tiap baris).

- [ ] **Step 1: Tes `tests/reports/export-xlsx.test.ts`**

```ts
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { profitLossToTable } from '@main/services/export/report-tables';
import { toXlsx } from '@main/services/export/xlsx.exporter';
import type { ProfitLoss } from '@main/services/reporting/profit-loss.service';

const sec = (lines: [string, string, number][]) => ({ lines: lines.map(([code, name, amount]) => ({ accountId: code, code, name, amount })), total: lines.reduce((a, l) => a + l[2], 0) });
const pl: ProfitLoss = { from: '2026-01-01', to: '2026-01-31',
  revenue: sec([['4101', 'Penjualan', 7_000_000], ['4201', 'Jasa', 3_000_000]]), cogs: sec([['5101', 'HPP', 4_000_000]]), grossProfit: 6_000_000,
  opex: sec([['6301', 'Listrik', 1_500_000], ['6201', 'Sewa', 500_000]]), operatingProfit: 4_000_000,
  otherIncome: sec([['7101', 'Bunga', 100_000]]), otherExpense: sec([['8101', 'Admin bank', 50_000]]), netProfit: 4_050_000 };

async function load(buf: Buffer) { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); return wb.worksheets[0]; }

describe('toXlsx', () => {
  it('menulis judul, nama usaha, periode, dan angka sebagai number berformat ribuan', async () => {
    const ws = await load(await toXlsx(profitLossToTable(pl, 'Toko Berkah')));
    expect(ws.getCell('A1').value).toBe('Toko Berkah');
    expect(String(ws.getCell('A3').value)).toContain('2026-01-01');
    let found: ExcelJS.Cell | undefined;
    ws.eachRow((row) => row.eachCell((c) => { if (c.value === 'Penjualan') found = row.getCell(2); }));
    expect(found!.value).toBe(7_000_000);
    expect(found!.numFmt).toBe('#,##0;[Red]-#,##0');
  });
  it('total ditulis sebagai formula beserta hasilnya', async () => {
    const ws = await load(await toXlsx(profitLossToTable(pl, 'Toko Berkah')));
    let net: ExcelJS.CellValue | undefined;
    ws.eachRow((row) => { if (row.getCell(1).value === 'Laba Bersih') net = row.getCell(2).value; });
    expect(net).toMatchObject({ result: 4_050_000 });
    expect((net as { formula: string }).formula).toMatch(/^[A-Z]+\d+[-+]/);
  });
});
```

Tambahkan tes adaptor murni (di berkas yang sama): `balanceSheetToTable` menghasilkan baris `Total Aset` dan `Total Liabilitas + Ekuitas` dengan nilai identik bila `balanced`; `agingToTable` memiliki kolom `Pihak`, `No. Dokumen`, `Jatuh Tempo`, `Sisa`, `Umur (hari)`; `ledgerToTable` memiliki kolom saldo berjalan.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** (`ExcelJS.Workbook`, `ws.getColumn(i).width`, `cell.numFmt`, `cell.value = { formula, result }`). **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(export): ekspor excel dan adaptor laporan"`

**Verify:** `npx vitest run tests/reports/export-xlsx.test.ts`. **Impacts:** —

---

## T6.6 Ekspor PDF 🟡

**Butuh:** T6.5 (memakai `ExportTable`; paralel diperbolehkan setelah `table.ts` ada)

**Files:**
- Create: `src/main/services/export/pdf.exporter.ts`
- Test: `tests/reports/export-pdf.test.ts`

**Interfaces — Produces:** `export async function toPdf(table: ExportTable): Promise<Buffer>`.

Aturan (PDFKit, tanpa font eksternal): A4 portrait, margin 40; kop = nama usaha (Helvetica-Bold 14), judul, periode; tabel dengan header kolom berlatar navy; kolom `money` rata kanan memakai `formatIDR` dengan spasi tak-pecah diganti spasi biasa; baris `section`/`total` tebal; otomatis pindah halaman dan mengulang header kolom; footer `Halaman n dari N` dan teks `Dibuat dengan UMKM Finance`.

- [ ] **Step 1: Tes `tests/reports/export-pdf.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { toPdf } from '@main/services/export/pdf.exporter';
import type { ExportTable } from '@main/services/export/table';

const base = (n: number): ExportTable => ({ title: 'Laporan Untung Rugi', businessName: 'Toko Berkah', periodLabel: '1 Jan 2026 - 31 Jan 2026',
  columns: [{ header: 'Keterangan', width: 300 }, { header: 'Jumlah', width: 150, money: true }],
  rows: Array.from({ length: n }, (_, i) => ({ cells: [`Baris ${i}`, 1_000 * i], kind: 'line' as const })) });
const pages = (buf: Buffer) => (buf.toString('latin1').match(/\/Type \/Page(?![s\w])/g) ?? []).length;

describe('toPdf', () => {
  it('menghasilkan PDF valid satu halaman untuk tabel kecil', async () => {
    const buf = await toPdf(base(5));
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(1500);
    expect(pages(buf)).toBe(1);
  });
  it('memecah tabel panjang ke beberapa halaman', async () => {
    expect(pages(await toPdf(base(200)))).toBeGreaterThanOrEqual(3);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** — kumpulkan chunk dari `doc.on('data')`, selesaikan pada `doc.on('end')`; gunakan `bufferPages: true` agar footer "Halaman n dari N" bisa ditulis setelah semua halaman dibuat (`doc.switchToPage(i)`).
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(export): ekspor pdf"`

**Verify:** `npx vitest run tests/reports/export-pdf.test.ts`. **Impacts:** —

---

## T6.7 IPC domain T6 + akuntansi lanjutan 🟡

**Butuh:** T6.4, T6.5, T6.6

**Files:**
- Create: `src/main/services/reporting/journal-query.service.ts`
- Create: `src/shared/ipc/reports.ts`, `src/main/ipc/reports.ipc.ts`
- Modify: `src/shared/ipc/index.ts` (`...reportsApi`), `src/main/services/container.ts` (`profitLoss`, `balanceSheet`, `cashFlow`, `fiscal`, `journalQuery`), `src/main/index.ts`
- Test: `tests/reports/journal-query.test.ts`, `tests/reports/ipc.test.ts`

**Interfaces — Produces:**

```ts
export interface JournalListRow { id: string; number: string; date: IsoDate; description: string; status: 'POSTED'|'REVERSED'; sourceModule: string; total: number }
export class JournalQueryService {
  constructor(db: Database.Database)
  list(ctx: Ctx, f?: { from?: IsoDate; to?: IsoDate; q?: string; limit?: number; offset?: number }): { rows: JournalListRow[]; total: number }  // urut tanggal desc
  getLines(ctx: Ctx, journalId: string): { code: string; name: string; debit: number; credit: number }[]
}
```

Kanal (`reportsApi`): `report:profitLoss` `{from,to}`, `report:balanceSheet` `{asOf}`, `report:cashFlow` `{from,to}`, `report:aging` `{type,asOf}`, `report:budget` `{periodKey}`, `report:trialBalance` `{asOf}`, `ledger:get` `{accountId,from,to}`, `coa:createAccount`, `coa:rename`, `coa:setActive`, `journal:list`, `journal:getLines`, `journal:postManual` (`{date, description, lines[min 2]}` → `engine.post` `sourceModule:'MANUAL'`), `journal:reverse` (`{journalId, reason}`, `reversalDate = todayLocal()`), `period:list`, `period:lock`, `period:unlock`, `fiscal:close`, `fiscal:list`, `export:report` (`{report, format:'xlsx'|'pdf', params}` → `{ filePath } | { canceled: true }`). `registerReports(register, services, db, deps: { showSaveDialog(defaultName: string, ext: 'xlsx'|'pdf'): Promise<string | undefined>; writeFile(path, buf) })` — dialog dan penulisan berkas disuntik agar tes tidak membuka jendela.

- [ ] **Step 1: Tes `tests/reports/journal-query.test.ts`** — kasus: `list` mengurut tanggal desc dan `total` = jumlah debit jurnal; `q` mencocokkan deskripsi dan nomor; `limit/offset`; `getLines` mengembalikan baris dengan kode+nama akun.
- [ ] **Step 2: Tes `tests/reports/ipc.test.ts`** (pola `fakeRegistrar`, `deps.showSaveDialog` mengembalikan path di `os.tmpdir()`): setup bisnis + transaksi; `report:profitLoss` menghasilkan `netProfit` benar; `journal:postManual` timpang → `UNBALANCED_JOURNAL_ERROR`; `journal:reverse` sukses; `export:report` `{report:'profitLoss', format:'xlsx'}` menulis berkas yang diawali `PK` (zip) dan mengembalikan `filePath`; dialog mengembalikan `undefined` → `{ canceled: true }` dan tidak ada berkas; `fiscal:close` lalu `period:unlock` → `PERIOD_LOCKED`.
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi** — `export:report` memilih adaptor (`profitLossToTable`, dst.), nama berkas bawaan `Laporan-Untung-Rugi-2026-01.xlsx`, `toXlsx`/`toPdf`, `writeFile`. Di `main/index.ts` rakit `deps` dengan `dialog.showSaveDialog` dan `fs.promises.writeFile`.
- [ ] **Step 5: Jalankan** — PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(reports): kanal ipc laporan, jurnal, ekspor"`

**Verify:** `npx vitest run tests/reports/journal-query.test.ts tests/reports/ipc.test.ts`. **Impacts:** `tests/cash/ipc.test.ts`, `tests/billing/ipc.test.ts`, `tests/assets/ipc.test.ts` (karena `container.ts`/`index.ts` berubah) — jalankan sekali.

---

## T6.8 UI Laporan 🟡

**Butuh:** T6.7

**Files:**
- Create: `src/renderer/src/lib/report-format.ts`, `pages/ReportsPage.tsx`, `components/reports/PeriodPicker.tsx`, `components/reports/ReportTable.tsx`
- Create (lanjutan, dikecualikan dari guard istilah): `pages/advanced/AdvancedAccountingPage.tsx`, `pages/advanced/LedgerTab.tsx`, `TrialBalanceTab.tsx`, `JournalTab.tsx`, `ChartOfAccountsTab.tsx`, `ClosingTab.tsx`
- Modify: `src/renderer/src/App.tsx` (halaman `reports`)
- Test: `tests/renderer/report-format.test.ts`

Tab `ReportsPage` (bahasa owner, INDEX §5): **Untung Rugi**, **Posisi Keuangan (Neraca)**, **Arus Uang**, **Tagihan Belum Lunas** (aging), **Anggaran**, **Akuntansi Lanjutan** (Buku Besar, Neraca Saldo, Buku Jurnal + form jurnal manual, Bagan Akun, Tutup Buku & Kunci Periode). `PeriodPicker` memakai `presetRange` dari `@shared/period` (Bulan ini, Bulan lalu, Tahun ini, Tahun lalu, Kustom) dengan `fiscalYearStart` dari `business:getProfile`. Tombol **Simpan Excel** dan **Simpan PDF** memanggil `export:report`; sukses → toast "Laporan disimpan"; batal → tidak ada pesan. Neraca menampilkan badge "Seimbang" bila `balanced`, dan bila tidak, selisih (teks + ikon, bukan warna saja).

**Interfaces — Produces:**

```ts
// lib/report-format.ts
export function formatAmountCell(n: number): string;            // 4_050_000 → 'Rp 4.050.000'; negatif → '(Rp 500.000)' (format akuntansi)
export function periodLabel(from: string, to: string): string;  // '1 Jan 2026 – 31 Jan 2026'; satu hari → '4 Nov 2026'; satu bulan penuh → 'November 2026'
```

- [ ] **Step 1: Tes `tests/renderer/report-format.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { formatAmountCell, periodLabel } from '@renderer/lib/report-format';

describe('report-format', () => {
  it('formatAmountCell', () => {
    expect(formatAmountCell(4_050_000).replace(/\s/g, ' ')).toBe('Rp 4.050.000');
    expect(formatAmountCell(-500_000).replace(/\s/g, ' ')).toBe('(Rp 500.000)');
    expect(formatAmountCell(0).replace(/\s/g, ' ')).toBe('Rp 0');
  });
  it('periodLabel', () => {
    expect(periodLabel('2026-11-04', '2026-11-04')).toBe('4 Nov 2026');
    expect(periodLabel('2026-11-01', '2026-11-30')).toBe('November 2026');
    expect(periodLabel('2026-01-01', '2026-03-31')).toBe('1 Jan 2026 – 31 Mar 2026');
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(ui): halaman laporan dan akuntansi lanjutan"`

**Verify:** `npx vitest run tests/renderer/report-format.test.ts`. **Impacts:** `tests/renderer/app-shell.test.tsx` (karena `App.tsx` berubah) — jalankan sekali.

**Gate T6:** INDEX §8 baris T6.
