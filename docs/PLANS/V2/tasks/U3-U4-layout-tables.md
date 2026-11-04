# U3–U4 — Layout Setinggi Layar, Tabel Pintar, Dashboard Penuh

Konteks wajib: V2 INDEX bagian 1–4. Tes di `tests/table/` dan `tests/renderer/`.

Kondisi awal (jangan dibaca ulang): `PageContainer` memakai `overflow-y-auto` dan `max-w-[1180px]`; `App.tsx` memakai `h-screen`; daftar transaksi/tagihan dirender manual per baris tanpa sort/cari/paginasi; satu-satunya `<table>` ada di `ReportTable` dan `pages/advanced/*`.

---

## U3.1 Shell setinggi layar, `PageContainer`, `fitRows`, `applyTable` 🟡

**Butuh:** U1.1

**Files:**
- Create: `src/renderer/src/lib/table-model.ts`, `src/renderer/src/hooks/useFitRows.ts`
- Modify: `src/renderer/src/components/layout/PageContainer.tsx`, `src/renderer/src/App.tsx`, `src/renderer/src/components/layout/Header.tsx` (tinggi 56 px)
- Test: `tests/table/table-model.test.ts`, `tests/table/page-container.test.tsx`

**Interfaces — Produces:** `applyTable`, `fitRows` (V2 INDEX §3); `useFitRows(rowHeight: number, reserved?: number): { ref: RefObject<HTMLDivElement>; rows: number }`; `PageContainer` props `{ title: string; actions?: ReactNode; fit?: boolean; children }`.

Aturan `PageContainer`: judul dan `actions` satu baris (`h1` 24 px) untuk menghemat tinggi; area isi `min-h-0 flex-1`; `fit` benar → `overflow-hidden` (anak wajib mengisi tinggi: `h-full`), `fit` salah (bawaan sementara selama migrasi) → `overflow-y-auto`. Tanpa `max-w`. Shell: `h-screen min-h-[640px] min-w-[1024px]` agar di bawah ukuran minimum halaman bisa digulir (DV-5).

- [ ] **Step 1: Tes** — `tests/table/table-model.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { applyTable, fitRows } from '@renderer/lib/table-model';

interface R { name: string; amount: number }
const rows: R[] = Array.from({ length: 25 }, (_, i) => ({ name: i % 5 === 0 ? `Bu Ani ${i}` : `Pak Budi ${i}`, amount: (i * 7919) % 1000 }));
const base = { searchText: (r: R) => r.name, sortValue: (k: string, r: R) => (k === 'amount' ? r.amount : r.name), pageSize: 10 };

describe('applyTable', () => {
  it('memaginasi dan menghitung total/pageCount', () => {
    const r = applyTable(rows, { ...base, page: 0 });
    expect(r).toMatchObject({ total: 25, pageCount: 3, page: 0 }); expect(r.rows).toHaveLength(10);
    expect(applyTable(rows, { ...base, page: 2 }).rows).toHaveLength(5);
  });
  it('halaman dijepit ke rentang valid', () => {
    expect(applyTable(rows, { ...base, page: 99 }).page).toBe(2);
    expect(applyTable(rows, { ...base, page: -3 }).page).toBe(0);
  });
  it('pencarian tidak peka huruf besar/kecil dan semua kata harus cocok', () => {
    expect(applyTable(rows, { ...base, page: 0, search: 'bu ani' }).total).toBe(5);
    expect(applyTable(rows, { ...base, page: 0, search: 'ani 10' }).total).toBe(1);
    expect(applyTable(rows, { ...base, page: 0, search: 'tidak ada' }).total).toBe(0);
  });
  it('mengurutkan angka secara numerik dan teks menurut locale Indonesia; sort stabil', () => {
    const asc = applyTable(rows, { ...base, page: 0, sort: { key: 'amount', dir: 'asc' } }).rows.map((r) => r.amount);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = applyTable(rows, { ...base, page: 0, sort: { key: 'amount', dir: 'desc' } }).rows.map((r) => r.amount);
    expect(desc[0]).toBe(Math.max(...rows.map((r) => r.amount)));
    const names = applyTable(rows, { ...base, page: 0, pageSize: 25, sort: { key: 'name', dir: 'asc' } }).rows.map((r) => r.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'id')));
  });
  it('pencarian dilakukan sebelum pengurutan dan paginasi', () => {
    const r = applyTable(rows, { ...base, page: 0, pageSize: 3, search: 'bu ani', sort: { key: 'amount', dir: 'desc' } });
    expect(r.total).toBe(5); expect(r.rows).toHaveLength(3); expect(r.pageCount).toBe(2);
  });
  it('data kosong: pageCount minimal 1', () => { expect(applyTable([], { ...base, page: 0 })).toMatchObject({ total: 0, pageCount: 1, page: 0 }); });
});

describe('fitRows', () => {
  it('baris = floor((tinggi - cadangan) / tinggi baris), minimal 3', () => {
    expect(fitRows(520, 40, 40)).toBe(12);
    expect(fitRows(100, 40, 40)).toBe(3);
    expect(fitRows(0, 40, 0)).toBe(3);
    expect(fitRows(100, 40, 40, 1)).toBe(1);
  });
});
```

  `page-container.test.tsx`: `fit` → kelas `overflow-hidden` pada area isi; tanpa `fit` → `overflow-y-auto`; `actions` dirender sejajar judul (`getByRole('heading')` dan tombol aksi berada dalam satu kontainer yang sama).
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** `table-model.ts`:

```ts
export function fitRows(height: number, rowHeight: number, reserved: number, min = 3): number {
  return Math.max(min, Math.floor((height - reserved) / rowHeight));
}
const collator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });
export function applyTable<T>(rows: T[], q: TableQuery<T>) {
  let list = rows;
  const terms = (q.search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length && q.searchText) list = list.filter((r) => { const t = q.searchText!(r).toLowerCase(); return terms.every((w) => t.includes(w)); });
  if (q.sort && q.sortValue) {
    const { key, dir } = q.sort; const sv = q.sortValue; const m = dir === 'asc' ? 1 : -1;
    list = list.map((r, i) => ({ r, i })).sort((a, b) => {
      const x = sv(key, a.r); const y = sv(key, b.r);
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
      return c !== 0 ? c * m : a.i - b.i;
    }).map((e) => e.r);
  }
  const pageCount = Math.max(1, Math.ceil(list.length / q.pageSize));
  const page = Math.min(Math.max(0, q.page), pageCount - 1);
  return { rows: list.slice(page * q.pageSize, (page + 1) * q.pageSize), total: list.length, pageCount, page };
}
```

  `useFitRows`: `ResizeObserver` pada `ref.current`, `rows = fitRows(el.clientHeight, rowHeight, reserved)`; nilai awal 10 sebelum terukur; bersihkan observer saat unmount.
- [ ] **Step 4: Jalankan** `npx vitest run tests/table` lalu `npx vitest run tests/renderer/app-shell.test.tsx` (App berubah) → PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(layout): shell setinggi layar, PageContainer fit, model tabel dan fitRows"`

**Verify:** `npx vitest run tests/table`. **Impacts:** `tests/renderer/app-shell.test.tsx`.

---

## U3.2 `DataTable` (klien + server) 🔴

**Butuh:** U3.1

**Files:**
- Create: `src/renderer/src/components/table/DataTable.tsx`
- Test: `tests/table/data-table.test.tsx`

**Interfaces — Produces:** `Column<T>`, `DataTableProps<T>` (V2 INDEX §3).

Perilaku wajib:
- Bilah atas: kolom cari `aria-label="Cari"` (hanya bila `searchText` atau mode `server`), `toolbar` slot di kanan.
- Header sortable berupa `<button>`; `<th scope="col" aria-sort="ascending|descending|none">`; klik bergilir asc → desc → asc.
- Baris tinggi 40 px (`h-10`), sel dipotong dengan `truncate` + atribut `title`; kolom bertanda `align: 'right'` memakai `font-mono tabular-nums`.
- Pager bawah: teks `Menampilkan {a}–{b} dari {total}`, tombol **Sebelumnya** / **Berikutnya** (nonaktif di tepi), indikator `Halaman n dari N`; bila hasil kosong: `emptyText`, atau `Tidak ada hasil untuk “{cari}”.` saat sedang mencari.
- `pageSize: 'fit'` → tinggi tersedia diukur dengan `useFitRows(40, 40 /*header*/ + 48 /*pager*/)`; angka → tetap. Mengganti ukuran halaman mengembalikan ke halaman pertama.
- Mode `server`: komponen **tidak** menyortir/menyaring/memotong `rows`; setiap perubahan (halaman, urutan, pencarian — debounce 250 ms, ukuran halaman hasil `fit`) memanggil `server.onChange({ page, pageSize, sort, search })`; `server.total` dipakai untuk pager. `onChange` dipanggil sekali saat mount setelah ukuran halaman diketahui.
- Kontainer `flex h-full min-h-0 flex-col`; area tabel `min-h-0 flex-1 overflow-hidden`.

- [ ] **Step 1: Tes** — `tests/table/data-table.test.tsx` (jsdom). Fixture: 25 baris `{ id, name, amount }`, kolom `name` (sortable) dan `amount` (sortable, rata kanan). Kasus:
  1. `pageSize={10}`: tampil 10 baris data dan teks `Menampilkan 1–10 dari 25`; klik **Berikutnya** → `11–20`; **Sebelumnya** nonaktif di halaman pertama, **Berikutnya** nonaktif di halaman terakhir.
  2. Klik header **Jumlah** → `aria-sort="ascending"` dan baris pertama = jumlah terkecil; klik lagi → `descending` dan baris pertama = terbesar.
  3. Mengetik `bu ani` pada **Cari** menyaring ke 5 baris, teks `Menampilkan 1–5 dari 5`; kata tanpa hasil → `Tidak ada hasil untuk “zzz”.`.
  4. Pencarian mengembalikan ke halaman 1 (berada di halaman 3 lalu mencari → halaman 1).
  5. `rows=[]` → `emptyText` tampil, pager nonaktif.
  6. Mode `server` (`rows` 10 baris, `server.total = 95`): menampilkan `Menampilkan 1–10 dari 95`; klik **Berikutnya** memanggil `onChange` dengan `page: 1` dan **tidak** mengubah baris yang dirender; klik header → `onChange` dengan `sort: { key, dir: 'asc' }`; mengetik pencarian → `onChange` dipanggil dengan `search` terisi setelah debounce (`vi.useFakeTimers`).
  7. Aksesibilitas: `getByRole('table', { name: caption })`, `columnheader` untuk tiap kolom, tombol pager punya nama yang tepat.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** Mode klien memakai `applyTable`; status `page/sort/search` lokal. Jangan membaca atau menulis `localStorage`. Tinggi baris dan cadangan diekspor sebagai konstanta `ROW_H = 40`, `CHROME_H = 88`.
- [ ] **Step 4: Jalankan** `npx vitest run tests/table` → PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(table): DataTable dengan urut, cari, paginasi otomatis (klien dan server)"`

**Verify:** `npx vitest run tests/table/data-table.test.tsx`. **Impacts:** —

---

## U3.3 Pakai `DataTable`: Transaksi, Tagihan, Kas, Aset, Anggaran 🟡

**Butuh:** U3.2

**Files:**
- Modify (service/IPC): `src/main/services/transaction.service.ts` (`TransactionFilter.sort`), `src/shared/ipc/cash.ts` (skema `sort`), `src/main/ipc/cash.ipc.ts`
- Modify (UI): `pages/TransactionsPage.tsx`, `BillsPage.tsx`, `CashPage.tsx`, `AssetsPage.tsx`; komponen `components/billing/AgingCards.tsx` (lebih ringkas)
- Test: `tests/cash/transaction.sort.test.ts`, `tests/renderer/transactions-page.test.tsx`, `tests/renderer/bills-page.test.tsx`

**Interfaces — Produces:** `TransactionFilter.sort?: { key: 'date' | 'amount' | 'description' | 'number'; dir: 'asc' | 'desc' }` (daftar putih; dipetakan ke kolom SQL `transaction_date`, `total_amount`, `description`, `transaction_number`; bawaan `date desc, number desc`).

Tata letak per halaman (semua memakai `PageContainer fit`; tombol aksi pindah ke slot `actions` agar hemat tinggi):
- **Uang Masuk & Keluar:** `DataTable` mode `server` (kolom: Tanggal, Keterangan, Rekening, Jenis, Jumlah, Aksi "Batalkan catatan"); chip filter jenis + rentang periode masuk `toolbar`; `limit/offset` dari `onChange`.
- **Tagihan:** kartu umur tagihan satu baris tipis di atas; `DataTable` klien (Pihak, No., Jatuh tempo, Status, Sisa, Aksi).
- **Kas & Rekening:** kiri tabel rekening (klien), kanan kartu total + tombol Tambah Modal/Ambil Uang Pribadi/Tambah rekening.
- **Aset & Anggaran:** tab tetap; tiap tab satu `DataTable` klien; form tambah dipindah ke panel kanan agar tabel tidak bergeser.

- [ ] **Step 1: Tes servis** — `tests/cash/transaction.sort.test.ts`: dengan fixture 3 transaksi (jumlah 4.500.000 / 750.000 / 1.000.000, tanggal berbeda): `list(ctx, { sort: { key: 'amount', dir: 'desc' } })` mengurut `[4.5jt, 1jt, 750rb]`; `asc` kebalikannya; `sort: { key: 'date', dir: 'asc' }` tanggal naik; tanpa `sort` urutan bawaan terbaru dahulu; kunci di luar daftar putih ditolak oleh zod IPC (`'transaction:list'` dengan `sort: { key: 'status; DROP' }` → `VALIDATION_ERROR`) — tidak ada interpolasi masukan pengguna ke SQL.
- [ ] **Step 2: Tes UI** — `transactions-page.test.tsx`: halaman memuat tabel `Daftar catatan` dengan header Tanggal/Keterangan/Rekening/Jenis/Jumlah; klik header **Jumlah** memanggil `invoke('transaction:list', objectContaining({ sort: { key: 'amount', dir: 'asc' } }))`; mengetik pada **Cari** memanggil dengan `q`; **Batalkan catatan** tetap membuka dialog alasan. `bills-page.test.tsx`: tab "Tagihan dari pemasok" menampilkan tabel; pencarian nama pihak menyaring baris; tombol **Tandai Lunas** membuka `PayModal`.
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi** service (`ORDER BY` dari peta statis + `, t.transaction_number DESC` sebagai tie-breaker), skema IPC, lalu halaman. Perbarui tes halaman lama (`tests/renderer/*`) hanya bila selektornya berubah.
- [ ] **Step 5: Jalankan** `npx vitest run tests/cash tests/renderer tests/copy` → PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(ui): tabel pintar pada transaksi, tagihan, kas, aset, anggaran"`

**Verify:** `npx vitest run tests/cash/transaction.sort.test.ts tests/renderer/transactions-page.test.tsx tests/renderer/bills-page.test.tsx`. **Impacts:** `tests/cash/transaction.reverse-list.test.ts`, `tests/cash/ipc.test.ts`.

---

## U3.4 Pakai `DataTable`: Akuntansi Lanjutan + laporan datar 🟡

**Butuh:** U3.2 (paralel dengan U3.3; berkas berbeda)

**Files:**
- Modify: `src/main/services/reporting/journal-query.service.ts` (`sort`), `src/shared/ipc/reports.ts` (`journal:list.sort`)
- Modify: `components/reports/ReportTable.tsx` (varian datar), `pages/advanced/JournalTab.tsx`, `ChartOfAccountsTab.tsx`, `ClosingTab.tsx`, `LedgerTab.tsx`, `TrialBalanceTab.tsx`, `pages/ReportsPage.tsx`
- Test: `tests/reports/journal-sort.test.ts`, `tests/renderer/report-table.test.tsx`

**Interfaces — Produces:** `JournalQueryService.list(…, { sort?: { key: 'date' | 'number' | 'total' | 'description'; dir } })`; `isFlatTable(t: ExportTable): boolean` (true bila tidak ada baris ber-`kind: 'section'`), diekspor dari `report-tables.ts` atau `ReportTable.tsx` dan diuji.

Aturan:
- **Datar** (aging, neraca saldo, buku besar, anggaran): `ReportTable` merender `DataTable` klien (sort + cari + paginasi otomatis); baris `kind: 'total'` ditampilkan sebagai **baris footer tetap** di bawah tabel (tidak ikut paginasi).
- **Berhierarki** (Untung Rugi, Posisi Keuangan, Arus Uang): tetap tabel statis ber-kepadatan rapat (`py-1.5`), kartu `overflow-y-auto` **hanya di dalam kartu** (pengecualian DV-5); tidak ada sort/cari.
- Buku Jurnal: `DataTable` server (`journal:list` dengan `sort/limit/offset/q`); baris dapat dibuka untuk melihat baris jurnal (sub-baris di bawahnya, tidak mengubah tinggi tetap — tampil sebagai panel samping/modal ringkas).
- Bagan Akun dan periode Tutup Buku: `DataTable` klien.

- [ ] **Step 1: Tes** — `tests/reports/journal-sort.test.ts`: 3 jurnal (total 500.000 / 200.000 / 100.000, tanggal berbeda): `sort: { key: 'total', dir: 'asc' }` → `[100rb, 200rb, 500rb]`; `desc` kebalikan; `sort: { key: 'date', dir: 'asc' }` tanggal naik; bawaan tanggal turun. `report-table.test.tsx`: `isFlatTable(profitLossTable) === false`, `isFlatTable(agingTable) === true`; `ReportTable` untuk aging menampilkan header yang dapat diklik (`aria-sort`) dan kolom **Cari**, sedangkan untuk Untung Rugi tidak ada kolom **Cari**; baris total aging tampil di footer.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** **Step 4: Jalankan** `npx vitest run tests/reports tests/renderer tests/copy` → PASS (halaman lanjutan dikecualikan dari guard istilah). **Step 5: Commit** — `git add -A && git commit -m "feat(ui): tabel pintar pada akuntansi lanjutan dan laporan datar"`

**Verify:** `npx vitest run tests/reports/journal-sort.test.ts tests/renderer/report-table.test.tsx`. **Impacts:** `tests/reports/journal-query.test.ts`, `tests/reports/ipc.test.ts`.

**Gate U3:** V2 INDEX §5.

---

## U4.1 Dashboard layar penuh tanpa scroll 🟡

**Butuh:** U3.1

**Files:**
- Modify: `pages/DashboardPage.tsx`, `components/dashboard/{ProfitHero,CashCard,AttentionList,RecentList,TrendChart,PeriodSegment}.tsx`
- Create: `components/dashboard/KpiStrip.tsx`
- Test: `tests/renderer/dashboard-page.test.tsx` (perbarui), `tests/renderer/dashboard-fit.test.tsx`

Tata letak (target 1366×768; konten ≈ 1118×712 setelah sidebar dan header):

```text
┌ sapaan + periode ─────────────── [Catat Uang Masuk F2] [Catat Uang Keluar F3] ┐  ~56 px (auto)
├ KpiStrip: [Untung bersih + kalimat (lebar 2)] [Uang masuk] [Uang keluar] [Uang saat ini + 3 rekening] ┤  ~140 px (auto)
├ 3 kolom, mengisi sisa tinggi (flex-1, min-h-0) ───────────────────────────────┤
│ Grafik 6 bulan (5/12) │ Perlu Diurus (4/12) │ Catatan Terakhir (3/12)         │
└───────────────────────────────────────────────────────────────────────────────┘
```

Aturan: kontainer halaman `flex h-full min-h-0 flex-col gap-3`; grafik memakai `ResponsiveContainer height="100%"` di dalam kartu `flex-1 min-h-0`; `AttentionList` dan `RecentList` memakai `useFitRows(rowHeight)` (76 px / 52 px) dan menampilkan paling banyak sebanyak baris yang muat, sisanya tautan **+N lainnya** (menuju halaman Tagihan / Uang Masuk & Keluar lewat `useNav`); daftar rekening di tile "Uang saat ini" maksimal 3 + "+N lagi". Semua `aria-label`/teks yang sudah dipakai tes lama (`Ringkasan untung`, `Perlu Diurus`, `Catat Uang Masuk`, dst.) dipertahankan.

- [ ] **Step 1: Tes** — `dashboard-fit.test.tsx` (jsdom; tinggi 0 → `fitRows` memakai minimum 3): ringkasan dengan 6 item perhatian → tampil 3 item + tautan `+3 lainnya`; dengan 2 item → tanpa tautan; 8 catatan terbaru → 3 baris + `+5 lainnya`; 5 rekening → 3 + `+2 lagi`; klik `+3 lainnya` mengubah halaman aktif ke `bills` (`useNav.getState().page`). Perbarui `dashboard-page.test.tsx` seperlunya (tes `Naik 72% dibanding bulan lalu`, ganti periode, data kosong, tombol catat tetap harus lulus).
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** **Step 4: Jalankan** `npx vitest run tests/renderer/dashboard-fit.test.tsx tests/renderer/dashboard-page.test.tsx tests/renderer/dashboard-copy.test.ts tests/renderer/app-shell.test.tsx tests/copy` → PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(ui): dashboard layar penuh tanpa scroll"`

**Verify:** `npx vitest run tests/renderer/dashboard-fit.test.tsx tests/renderer/dashboard-page.test.tsx`. **Impacts:** `tests/renderer/app-shell.test.tsx`.

**Gate U4:** V2 INDEX §5. Pembuktian "tanpa scroll" yang sebenarnya (ukuran piksel) dilakukan di U6.2.
