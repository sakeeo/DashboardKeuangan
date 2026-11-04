# T7 — Dashboard Owner

Konteks wajib: INDEX bagian 1–5. Tes di `tests/dashboard/`, `tests/perf/`, `tests/copy/`. Acuan tata letak, teks, dan interaksi: `docs/mockups/dashboard2.html` (lihat file itu hanya saat mengerjakan T7.2).

Definisi angka dashboard (semua dari jurnal, bukan tabel dokumen):
- **Uang masuk** = jumlah bersih akun REVENUE (4xxx, 7xxx) dalam rentang = `kredit − debit` (pengakuan pendapatan, jadi faktur yang belum dibayar sudah dihitung; pelunasan piutang bukan pendapatan baru).
- **Uang keluar** = jumlah bersih akun EXPENSE (5xxx, 6xxx, 8xxx) = `debit − kredit`. Prive, modal, dan transfer tidak masuk.
- **Untung** = masuk − keluar; **margin** = `round(untung × 100 / masuk)` (0 bila masuk = 0).
- **Perubahan** (`deltaPct`) = `round((untung − untungSebelumnya) × 100 / untungSebelumnya)` bila `untungSebelumnya > 0`, selain itu `null`.

---

## T7.1 `DashboardService` + tes kinerja 🔴

**Butuh:** T4.5, T5.4, T6.1

**Files:**
- Create: `src/main/services/dashboard.service.ts`
- Test: `tests/dashboard/dashboard.test.ts`, `tests/perf/reports.perf.test.ts`

**Interfaces — Consumes:** `getMovements`, `presetRange`/`previousRange` (`@shared/period`), `FinancialAccountService.list`, `AgingService.listAttention`, `TransactionService.list`, `BudgetService.getBudgetVsActual`.
**Produces:**

```ts
export type DashboardPreset = 'hari' | 'minggu' | 'bulan' | 'tahun';
export interface DashboardSummary {
  preset: DashboardPreset; range: { from: IsoDate; to: IsoDate };
  cash: { total: number; accounts: { id: string; name: string; kind: string; balance: number }[] };
  income: number; expense: number; profit: number; marginPct: number; deltaPct: number | null;
  receivables: { outstanding: number; overdueCount: number }; payables: { outstanding: number; overdueCount: number };
  attention: AttentionItem[];                       // maks 5, urutan dari listAttention
  recent: TransactionListRow[];                     // 5 transaksi terakhir berstatus POSTED
  trend: { month: string; income: number; expense: number }[];   // 6 bulan kalender berakhir di bulan `today` (urut lama→baru), bulan kosong bernilai 0
  budgetAlerts: BudgetRow[];                        // level WARN/OVER bulan berjalan, maks 3
}
export class DashboardService {
  constructor(db: Database.Database, deps: { financial: FinancialAccountService; aging: AgingService; transactions: TransactionService; budget: BudgetService })
  getSummary(ctx: Ctx, preset: DashboardPreset, today: IsoDate): DashboardSummary
}
```

`fiscalYearStart` dibaca dari `businesses.fiscal_year_start`. `receivables.outstanding` = `SUM(total_amount − paid_amount)` faktur non-`VOID` dengan sisa > 0 (`payables` dari `bills`); `overdueCount` = jumlah yang `due_date < today`. Tren memakai satu `getMovements` per bulan (6 panggilan) atau satu query terkelompok per bulan — pilih yang lolos tes kinerja.

- [ ] **Step 1: Tes `tests/dashboard/dashboard.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { createServices } from '@main/services/container';
import { createTestDb, makeBusiness } from '../helpers/db';
import { categoryId, makeCashBank } from '../helpers/fixtures';

const TODAY = '2026-11-04';
function setup() {
  const db = createTestDb(); const { ctx } = makeBusiness(db); const fa = makeCashBank(db, ctx); const s = createServices(db);
  let k = 0; const key = () => `dash-key-${String(++k).padStart(4, '0')}`;
  const income = (date: string, amount: number, to = fa.bank) => s.transactions.create(ctx, { type: 'INCOME', date, amount, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: to, idempotencyKey: key() });
  const expense = (date: string, amount: number, cat: string, from = fa.kasToko) => s.transactions.create(ctx, { type: 'EXPENSE', date, amount, categoryId: categoryId(db, ctx, cat), financialAccountId: from, idempotencyKey: key() });
  income('2026-10-05', 3_000_000); expense('2026-10-06', 1_000_000, 'Belanja stok barang');           // Oktober: untung 2.000.000
  income('2026-11-04', 4_500_000);                                                                       // November
  expense('2026-11-03', 750_000, 'Listrik, air & internet'); expense('2026-11-01', 320_000, 'Pengeluaran lainnya');
  return { db, ctx, fa, s };
}

describe('DashboardService.getSummary', () => {
  it('bulan ini: masuk, keluar, untung, margin, dan perubahan vs bulan lalu', () => {
    const { ctx, s } = setup(); const r = s.dashboard.getSummary(ctx, 'bulan', TODAY);
    expect(r.range).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(r).toMatchObject({ income: 4_500_000, expense: 1_070_000, profit: 3_430_000, marginPct: 76, deltaPct: 72 });
  });
  it('hari ini hanya memuat transaksi hari ini', () => {
    const { ctx, s } = setup(); const r = s.dashboard.getSummary(ctx, 'hari', TODAY);
    expect(r).toMatchObject({ income: 4_500_000, expense: 0, profit: 4_500_000, marginPct: 100, deltaPct: null });
  });
  it('kas total = jumlah saldo rekening dari jurnal', () => {
    const { ctx, s } = setup(); const r = s.dashboard.getSummary(ctx, 'bulan', TODAY);
    expect(r.cash.total).toBe(3_000_000 + 4_500_000 - 1_000_000 - 750_000 - 320_000);
    expect(r.cash.accounts.map((a) => a.name)).toEqual(expect.arrayContaining(['Kas Toko', 'BCA', 'GoPay']));
  });
  it('tren 6 bulan: Jun–Nov, bulan kosong bernilai 0', () => {
    const { ctx, s } = setup(); const t = s.dashboard.getSummary(ctx, 'bulan', TODAY).trend;
    expect(t.map((x) => x.month)).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    expect(t.map((x) => x.income)).toEqual([0, 0, 0, 0, 3_000_000, 4_500_000]);
    expect(t[4].expense).toBe(1_000_000);
  });
  it('transaksi terbaru: 5 baris POSTED, yang dibatalkan tidak ikut dan angka kembali net nol', () => {
    const { db, ctx, fa, s } = setup();
    const r1 = s.transactions.create(ctx, { type: 'INCOME', date: '2026-11-04', amount: 100_000, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'dash-extra-01' });
    s.transactions.reverse(ctx, r1.transactionId, 'salah', '2026-11-04');
    const r = s.dashboard.getSummary(ctx, 'bulan', TODAY);
    expect(r.recent).toHaveLength(5);
    expect(r.recent.every((x) => x.status === 'POSTED')).toBe(true);
    expect(r.income).toBe(4_500_000);
  });
});
```

- [ ] **Step 2: Tes perhatian & anggaran** (di berkas yang sama): buat faktur jatuh tempo `2026-10-30` (belum dibayar) dan tagihan jatuh tempo `2026-11-07`; `attention` memuat `INVOICE_OVERDUE` lebih dulu lalu `BILL_DUE_SOON`; `receivables.overdueCount === 1`; anggaran listrik Rp800.000 untuk `2026-11` dengan realisasi Rp750.000 → `budgetAlerts[0].level === 'WARN'`.
- [ ] **Step 3: Tes kinerja `tests/perf/reports.perf.test.ts`** — isi 10.000 jurnal lewat INSERT mentah dalam satu `db.transaction` (`journal_entries` dengan nomor `PERF-<i>`, tanggal tersebar 2026, sumber `MANUAL`; dua `journal_lines` ke akun acak dari `['1102','1201','4101','5101','6301','3101']`, nominal acak dengan seed tetap, seimbang). Ukur dengan `performance.now()`: `getProfitAndLoss(tahun)`, `getBalanceSheet`, `getCashFlow(tahun)`, `getTrialBalance`, dan `dashboard.getSummary('tahun')` masing-masing **< 500 ms** (NFR PRD §6). Beri `it(..., 30_000)` untuk waktu penyiapan data. Bila ada yang gagal: periksa `EXPLAIN QUERY PLAN` pada query `getMovements` dan pastikan `idx_journal_lines_account_entry`/`idx_journal_entries_business_date` dipakai; perbaiki query, jangan longgarkan ambang.
- [ ] **Step 4: Jalankan, gagal.** **Step 5: Implementasi.** Tambahkan `dashboard: new DashboardService(db, { financial, aging, transactions, budget })` ke `container.ts` (properti baru saja).
- [ ] **Step 6: Jalankan** `npx vitest run tests/dashboard/dashboard.test.ts tests/perf/reports.perf.test.ts` → PASS.
- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat(dashboard): DashboardService dan tes kinerja"`

**Verify:** `npx vitest run tests/dashboard/dashboard.test.ts tests/perf/reports.perf.test.ts`. **Impacts:** —

---

## T7.2 UI Dashboard 🟡

**Butuh:** T7.1, T3.8

**Files:**
- Create: `src/shared/ipc/dashboard.ts`, `src/main/ipc/dashboard.ipc.ts`
- Modify: `src/shared/ipc/index.ts` (`...dashboardApi`), `src/main/index.ts`
- Create: `src/renderer/src/lib/dashboard-copy.ts`, `pages/DashboardPage.tsx`, `components/dashboard/ProfitHero.tsx`, `CashCard.tsx`, `AttentionList.tsx`, `TrendChart.tsx`, `RecentList.tsx`, `PeriodSegment.tsx`
- Modify: `src/renderer/src/App.tsx` (halaman `dashboard`)
- Test: `tests/renderer/dashboard-copy.test.ts`, `tests/renderer/dashboard-page.test.tsx`

Kanal: `dashboard:getSummary` (`{ preset: 'hari'|'minggu'|'bulan'|'tahun' }`, `today = todayLocal()`; memanggil `aging.refreshOverdue` lebih dulu).

**Interfaces — Produces (`lib/dashboard-copy.ts`, murni):**

```ts
export function greeting(hour: number, name: string): string;       // <11 'Selamat pagi, X' · <15 siang · <18 sore · selain itu malam
export function describeProfit(s: { profit: number; income: number; expense: number; marginPct: number; deltaPct: number | null; compareLabel: string }):
  { tone: 'good' | 'bad' | 'empty'; badge: string; sentence: string };
export function trendInsight(trend: { month: string; income: number }[]): string | null;
export function attentionText(i: AttentionItem): { title: string; status: string; actionLabel: string };
export const PRESET_LABEL: Record<'hari'|'minggu'|'bulan'|'tahun', { label: string; compare: string }>;   // 'hari ini'/'kemarin', 'minggu ini'/'minggu lalu', 'bulan ini'/'bulan lalu', 'tahun ini'/'tahun lalu'
```

Teks persis (dari mockup): `good` → badge `Usaha Anda sehat`, kalimat `Dari setiap Rp 100 yang masuk, Rp {marginPct} jadi untung.` + (bila `deltaPct !== null`: ` Naik {n}% dibanding {compareLabel}.` atau ` Turun {n}% dibanding {compareLabel}.`); `bad` (profit < 0) → badge `Pengeluaran lebih besar dari pemasukan`, kalimat `Pengeluaran lebih besar Rp {formatThousands(-profit)} dari pemasukan. Periksa pengeluaran terbesar Anda.`; `empty` (income = 0 dan expense = 0) → badge `Belum ada catatan`, kalimat `Belum ada catatan pada periode ini. Mulai dengan mencatat uang masuk atau uang keluar.`. `trendInsight`: bulan terakhir pendapatannya tertinggi dan > 0 → `{NamaBulan} adalah bulan terbaik Anda dalam 6 bulan terakhir.` selain itu `null`. `attentionText`: `INVOICE_OVERDUE` → title `{pihak} belum bayar`, status `Terlambat {n} hari`, aksi `Tandai Lunas`; `BILL_OVERDUE` → `Bayar {pihak}`, `Terlambat {n} hari`, `Bayar Sekarang`; `BILL_DUE_SOON` → `Bayar {pihak}`, `Jatuh tempo {n} hari lagi` (`hari ini` bila 0), `Bayar Sekarang`.

- [ ] **Step 1: Tes `tests/renderer/dashboard-copy.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { attentionText, describeProfit, greeting, trendInsight } from '@renderer/lib/dashboard-copy';

describe('dashboard-copy', () => {
  it('greeting menurut jam', () => {
    expect(greeting(9, 'Pak Budi')).toBe('Selamat pagi, Pak Budi');
    expect(greeting(13, 'Pak Budi')).toBe('Selamat siang, Pak Budi');
    expect(greeting(17, 'Pak Budi')).toBe('Selamat sore, Pak Budi');
    expect(greeting(20, 'Pak Budi')).toBe('Selamat malam, Pak Budi');
  });
  it('describeProfit: sehat, rugi, kosong', () => {
    expect(describeProfit({ profit: 3_430_000, income: 4_500_000, expense: 1_070_000, marginPct: 76, deltaPct: 72, compareLabel: 'bulan lalu' }))
      .toEqual({ tone: 'good', badge: 'Usaha Anda sehat', sentence: 'Dari setiap Rp 100 yang masuk, Rp 76 jadi untung. Naik 72% dibanding bulan lalu.' });
    expect(describeProfit({ profit: 1, income: 10, expense: 9, marginPct: 10, deltaPct: -5, compareLabel: 'kemarin' }).sentence).toContain('Turun 5% dibanding kemarin.');
    expect(describeProfit({ profit: 1, income: 10, expense: 9, marginPct: 10, deltaPct: null, compareLabel: 'kemarin' }).sentence).toBe('Dari setiap Rp 100 yang masuk, Rp 10 jadi untung.');
    expect(describeProfit({ profit: -500_000, income: 1_000_000, expense: 1_500_000, marginPct: -50, deltaPct: null, compareLabel: 'x' }))
      .toEqual({ tone: 'bad', badge: 'Pengeluaran lebih besar dari pemasukan', sentence: 'Pengeluaran lebih besar Rp 500.000 dari pemasukan. Periksa pengeluaran terbesar Anda.' });
    expect(describeProfit({ profit: 0, income: 0, expense: 0, marginPct: 0, deltaPct: null, compareLabel: 'x' }).tone).toBe('empty');
  });
  it('trendInsight', () => {
    expect(trendInsight([{ month: '2026-10', income: 3_000_000 }, { month: '2026-11', income: 4_500_000 }])).toBe('November adalah bulan terbaik Anda dalam 6 bulan terakhir.');
    expect(trendInsight([{ month: '2026-10', income: 9_000_000 }, { month: '2026-11', income: 4_500_000 }])).toBeNull();
    expect(trendInsight([{ month: '2026-11', income: 0 }])).toBeNull();
  });
  it('attentionText', () => {
    const base = { docId: 'd', number: 'N', dueDate: '2026-11-10', outstanding: 1, daysOverdue: 0, daysUntilDue: 0 };
    expect(attentionText({ ...base, kind: 'INVOICE_OVERDUE', partyName: 'CV Sejahtera Abadi', daysOverdue: 5 }))
      .toEqual({ title: 'CV Sejahtera Abadi belum bayar', status: 'Terlambat 5 hari', actionLabel: 'Tandai Lunas' });
    expect(attentionText({ ...base, kind: 'BILL_DUE_SOON', partyName: 'PT Sumber Makmur', daysUntilDue: 3 }))
      .toEqual({ title: 'Bayar PT Sumber Makmur', status: 'Jatuh tempo 3 hari lagi', actionLabel: 'Bayar Sekarang' });
    expect(attentionText({ ...base, kind: 'BILL_DUE_SOON', partyName: 'P', daysUntilDue: 0 }).status).toBe('Jatuh tempo hari ini');
  });
});
```

- [ ] **Step 2: Tes halaman `tests/renderer/dashboard-page.test.tsx`** (jsdom; `invoke` mock menjawab `dashboard:getSummary` dengan ringkasan: `profit 3_430_000`, `income 4_500_000`, `expense 1_070_000`, `marginPct 76`, `deltaPct 72`, kas total `101_750_000`, satu item `attention`, `recent` kosong, `trend` 6 bulan). Pastikan: hero menampilkan `Rp 3.430.000` dan kalimat `Naik 72% dibanding bulan lalu.`; klik chip `Hari ini` memanggil `invoke('dashboard:getSummary', { preset: 'hari' })`; ringkasan kosong (semua nol) menampilkan `Belum ada catatan pada periode ini.`; tombol `Catat Uang Masuk` memanggil `openQuickEntry('in')` (spy pada store dari T3.8).
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi.** Gunakan Recharts `BarChart` (batang pendapatan `#059669`, beban `#CBD5E1`) dengan `aria-label` ringkas seperti grafik pada mockup; kartu hero latar navy `#0F172A`, tombol aksi utama dua kolom (hijau "Catat Uang Masuk", garis "Catat Uang Keluar"); `TanStack Query` kunci `['dashboard', preset]` dan `invalidateQueries(['dashboard'])` setelah transaksi tersimpan/dibatalkan/dilunasi. Aksi `AttentionList` membuka `PayModal` dari T4.7.
- [ ] **Step 5: Jalankan** — PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(ui): dashboard owner"`

**Verify:** `npx vitest run tests/renderer/dashboard-copy.test.ts tests/renderer/dashboard-page.test.tsx`. **Impacts:** `tests/renderer/app-shell.test.tsx` (karena `App.tsx` berubah) dan `tests/ipc/router.test.ts` (karena `index.ts` kanal berubah) — jalankan sekali.

---

## T7.3 Navigasi global, shortcut, guard istilah 🟢

**Butuh:** T7.2

**Files:**
- Create: `src/renderer/src/hooks/useGlobalShortcuts.ts`
- Modify: `src/renderer/src/App.tsx` (panggil hook), komponen tombol aksi (tampilkan petunjuk `F2`/`F3`)
- Test: `tests/renderer/shortcuts.test.tsx`, `tests/copy/jargon.test.ts`

Pintasan: `F2` → `openQuickEntry('in')`; `F3` → `openQuickEntry('out')`; `Alt+1`…`Alt+8` → pindah ke menu sesuai urutan `NAV_ITEMS`. `Esc` sudah ditangani modal masing-masing.

- [ ] **Step 1: Tes shortcut `tests/renderer/shortcuts.test.tsx`**

```tsx
// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGlobalShortcuts } from '@renderer/hooks/useGlobalShortcuts';
import { NAV_ITEMS, useNav } from '@renderer/stores/nav';
import * as quick from '@renderer/lib/quick-entry';

function Harness() { useGlobalShortcuts(); return null; }
beforeEach(() => { useNav.setState({ page: 'dashboard' }); vi.restoreAllMocks(); });

describe('useGlobalShortcuts', () => {
  it('F2 dan F3 membuka catat uang masuk/keluar', () => {
    const spy = vi.spyOn(quick, 'openQuickEntry').mockImplementation(() => {});
    render(<Harness />);
    fireEvent.keyDown(document, { key: 'F2' }); fireEvent.keyDown(document, { key: 'F3' });
    expect(spy.mock.calls).toEqual([['in'], ['out']]);
  });
  it('Alt+3 pindah ke menu ketiga; Alt+9 diabaikan', () => {
    render(<Harness />);
    fireEvent.keyDown(document, { key: '3', altKey: true });
    expect(useNav.getState().page).toBe(NAV_ITEMS[2].id);
    fireEvent.keyDown(document, { key: '9', altKey: true });
    expect(useNav.getState().page).toBe(NAV_ITEMS[2].id);
  });
});
```

- [ ] **Step 2: Tes guard istilah `tests/copy/jargon.test.ts`** — menjaga bahasa owner di layar utama (INDEX §5). Halaman lanjutan dikecualikan.

```ts
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = 'src/renderer/src';
const EXCLUDE = [`pages${sep}advanced`, `components${sep}advanced`];
const BANNED = ['debit', 'debet', 'kredit', 'posting', 'settlement', 'reversal', 'coa', 'double-entry', 'receivable', 'payable'];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : []; });
}
function visibleStrings(src: string): string[] {
  const noComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const lits = [...noComments.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map((m) => m[2]).filter((s) => /\s/.test(s) || /^[A-Z]/.test(s));
  const jsx = [...noComments.matchAll(/>([^<>{}]+)</g)].map((m) => m[1].trim()).filter(Boolean);
  return [...lits, ...jsx];
}

describe('guard istilah akuntansi di layar utama', () => {
  it('tidak ada istilah teknis di teks yang tampil ke owner', () => {
    const hits: string[] = [];
    for (const f of files(ROOT)) {
      if (EXCLUDE.some((e) => relative(ROOT, f).startsWith(e))) continue;
      for (const s of visibleStrings(readFileSync(f, 'utf8'))) {
        for (const w of BANNED) if (new RegExp(`\\b${w}\\b`, 'i').test(s)) hits.push(`${relative(ROOT, f)}: "${s}" memuat "${w}"`);
      }
    }
    expect(hits).toEqual([]);
  });
});
```

Jika tes menemukan pelanggaran, ganti teks sesuai glosarium (INDEX §5) — bukan menambah kata ke pengecualian. Teks "Pembukuan (jurnal) dibuat otomatis" tetap diperbolehkan (kata `jurnal` tidak dilarang).
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi hook** (`useEffect` + `document.addEventListener('keydown', …)`, bersihkan saat unmount; `Alt+angka` memakai `e.altKey && /^[1-8]$/.test(e.key)`; `e.preventDefault()` untuk F2/F3).
- [ ] **Step 5: Jalankan** — PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(ui): shortcut global dan guard istilah"`

**Verify:** `npx vitest run tests/renderer/shortcuts.test.tsx tests/copy/jargon.test.ts`. **Impacts:** `tests/renderer/app-shell.test.tsx` (karena `App.tsx` berubah) — jalankan sekali.

**Gate T7:** INDEX §8 baris T7.
