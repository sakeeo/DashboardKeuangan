# U5–U6 — Kop Laporan dari Profil dan Pengerasan Tampilan

Konteks wajib: V2 INDEX bagian 1–4. Tes di `tests/reports/`, `tests/ui/`, `tests/e2e/`.

---

## U5.1 Kop laporan dari profil usaha (layar, Excel, PDF) 🔴

**Butuh:** U2.1

**Files:**
- Create: `src/main/services/export/header.ts`, `src/renderer/src/lib/report-header.ts`, `src/renderer/src/components/reports/ReportHeader.tsx`
- Modify: `src/main/services/export/table.ts` (ganti `businessName: string` → `header: BusinessHeader`), `report-tables.ts` (semua adaptor menerima `header: BusinessHeader`), `xlsx.exporter.ts`, `pdf.exporter.ts`, `src/main/ipc/reports.ipc.ts`
- Modify (UI): `components/reports/ReportTable.tsx`, `pages/ReportsPage.tsx`, `pages/advanced/LedgerTab.tsx`, `TrialBalanceTab.tsx`
- Test: `tests/reports/export-header.test.ts`; perbarui `export-xlsx.test.ts`, `export-pdf.test.ts`, `ipc.test.ts`; `tests/renderer/report-table.test.tsx`

**Interfaces — Produces:**

```ts
// export/header.ts (murni; dipakai layar, Excel, PDF)
export function headerLines(h: BusinessHeader): { name: string; lines: string[] };
// lines = [alamat, 'telepon · email'] tanpa entri kosong; name = h.name
// ExportTable
export interface ExportTable { title: string; periodLabel: string; header: BusinessHeader; columns: ExportColumn[]; rows: TableRow[] }
// renderer/lib/report-header.ts
export function toHeader(p: BusinessProfile | null): BusinessHeader;     // null → { name: 'Usaha', address: null, phone: null, email: null, logoDataUrl: null }
// adaptor: profitLossToTable(r, header), balanceSheetToTable(r, header), cashFlowToTable(r, header), agingToTable(r, title, header),
//          budgetToTable(rows, periodKey, header), trialBalanceToTable(r, header), ledgerToTable(r, from, to, header)
```

Tata letak kop (DV-7):
- **Excel:** baris 1–3 = kop (nama tebal 14, alamat, `telepon · email`); bila ada logo, gambar 60×60 di `A1` (`wb.addImage({ base64: dataUrl, extension: 'png' | 'jpeg' })`, `ws.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 60, height: 60 } })`) dan teks kop mulai kolom B (kolom A dilebarkan ≥ 10); baris 4 = judul laporan, baris 5 = periode, baris 7 = header kolom (`HEADER_ROW = 7`, sebelumnya 5).
- **PDF:** bila ada logo `doc.image(buffer, MARGIN, MARGIN, { fit: [56, 56] })` dan teks kop di `x = MARGIN + 68`; tanpa logo teks mulai `MARGIN`; garis pemisah tipis di bawah kop; lalu judul dan periode; tabel dimulai di bawahnya. Logo dikirim sebagai data URL → `Buffer.from(base64, 'base64')`. Gagal membaca logo **tidak boleh** menggagalkan ekspor (tangkap, lanjut tanpa logo).
- **Layar:** `ReportHeader` di atas tabel laporan (logo kiri 48 px, nama tebal, alamat, kontak) dan di atas Buku Besar/Neraca Saldo.
- Profil kosong → hanya nama.

- [ ] **Step 1: Tes** — `tests/reports/export-header.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { headerLines } from '@main/services/export/header';

const base = { name: 'Toko Berkah', address: null, phone: null, email: null, logoDataUrl: null };
describe('headerLines', () => {
  it('hanya nama bila profil kosong', () => { expect(headerLines(base)).toEqual({ name: 'Toko Berkah', lines: [] }); });
  it('alamat dan kontak digabung dengan titik tengah, entri kosong dibuang', () => {
    expect(headerLines({ ...base, address: 'Jl. Merdeka 1', phone: '0812-3456', email: 'toko@contoh.id' }).lines).toEqual(['Jl. Merdeka 1', '0812-3456 · toko@contoh.id']);
    expect(headerLines({ ...base, phone: '0812-3456' }).lines).toEqual(['0812-3456']);
    expect(headerLines({ ...base, email: 'toko@contoh.id' }).lines).toEqual(['toko@contoh.id']);
  });
});
```

  Pembuat logo uji (tanpa PNG tulisan tangan; `sharp` sudah terpasang): `const logo = 'data:image/png;base64,' + (await sharp({ create: { width: 8, height: 8, channels: 3, background: '#0F172A' } }).png().toBuffer()).toString('base64');`.
  `export-xlsx.test.ts` (perbarui, tambah): tanpa logo → `A1` = nama usaha, `A2` = alamat, `A3` = `telepon · email`, `A4` = judul, `A5` memuat tanggal periode, baris header kolom pada baris 7, **tidak ada** gambar (`ws.getImages()` kosong); dengan logo → `ws.getImages()` panjang 1, nama usaha pada `B1`, judul pada `A4`. Total tetap berupa formula (`{ formula, result }`) dan angka tetap bernomor format ribuan. `export-pdf.test.ts` (tambah): dengan logo, buffer memuat `/Subtype /Image`; tanpa logo tidak; keduanya diawali `%PDF-` dan tabel panjang tetap > 1 halaman. `ipc.test.ts` (tambah): setelah `business:updateProfile` dan `business:setLogo`, `export:report` xlsx menghasilkan zip yang memuat entri `xl/media/` dan teks alamat pada `xl/sharedStrings.xml` (baca dengan `exceljs` atau cari byte string di zip yang tidak terkompresi — gunakan `exceljs` memuat ulang lalu cek sel).
  `report-table.test.tsx` (tambah): `ReportTable` menampilkan nama usaha, alamat, kontak, dan `<img alt="Logo usaha">` bila ada logo.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** (urut: `header.ts`, `table.ts`, adaptor, xlsx, pdf, `reports.ipc.ts` memakai `s.business.getHeader() ?? { name: 'Usaha', … }`, UI).
- [ ] **Step 4: Jalankan** `npx vitest run tests/reports tests/renderer/report-table.test.tsx tests/renderer/report-format.test.ts` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat(reports): kop laporan dari profil usaha (layar, excel, pdf)"`

**Verify:** `npx vitest run tests/reports/export-header.test.ts tests/reports/export-xlsx.test.ts tests/reports/export-pdf.test.ts tests/reports/ipc.test.ts`. **Impacts:** `tests/renderer/report-table.test.tsx`.

**Gate U5:** V2 INDEX §5.

---

## U6.1 `Modal` bersama (fokus terjebak, Esc, ukuran seragam) 🟡

**Butuh:** U3.3, U4.1 (agar berkas halaman tidak bentrok)

**Files:**
- Create: `src/renderer/src/components/shared/Modal.tsx`
- Modify (hanya mengganti kerangka overlay): `QuickEntryModal.tsx`, `TransferModal.tsx`, `PayModal.tsx`, `NewDocumentModal.tsx`, `EquityModal.tsx`, `ConfirmDialog.tsx`, dialog pelepasan aset di `AssetsPage.tsx`
- Test: `tests/ui/modal.test.tsx`

**Interfaces — Produces:** `Modal({ open, title, titleId?, size?: 'sm' | 'md' | 'lg', onClose, children, footer? })`: `role="dialog" aria-modal="true" aria-labelledby`, latar `bg-scrim/55`, klik latar dan `Esc` menutup, fokus awal ke elemen fokus pertama (atau tombol tutup), **Tab/Shift+Tab terjebak** di dalam dialog, fokus **kembali** ke pemicu saat ditutup, isi dapat digulir di dalam dialog (`max-h-[90vh] overflow-y-auto`) sehingga halaman di belakangnya tidak bergeser. Lebar: `sm` 440, `md` 540, `lg` 680 px.

- [ ] **Step 1: Tes** — `tests/ui/modal.test.tsx`: (a) `open=false` tidak merender apa pun; (b) `open` → `getByRole('dialog', { name: 'Judul' })`; (c) `Esc` memanggil `onClose`; klik latar memanggil `onClose`, klik isi tidak; (d) fokus awal berada di dalam dialog; (e) dengan dua tombol di dalam, `Tab` pada tombol terakhir memindahkan fokus ke tombol pertama, `Shift+Tab` pada yang pertama ke yang terakhir; (f) setelah ditutup (`rerender open=false`), fokus kembali ke tombol pemicu yang sebelumnya aktif.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi `Modal`**, lalu ganti kerangka overlay pada tujuh pemakai **tanpa mengubah perilaku**. **Step 4: Jalankan** `npx vitest run tests/ui tests/renderer tests/settings tests/copy` → seluruh tes lama tetap lulus. **Step 5: Commit** — `git add -A && git commit -m "feat(ui): komponen Modal bersama dengan jebakan fokus"`

**Verify:** `npx vitest run tests/ui/modal.test.tsx`. **Impacts:** `tests/renderer` (semua tes modal lama).

---

## U6.2 Pengerasan UX: sidebar ringkas, skeleton, ErrorBoundary, empty state 🟡

**Butuh:** U6.1

**Files:**
- Create: `components/shared/Skeleton.tsx`, `components/shared/ErrorBoundary.tsx`, `src/renderer/src/stores/sidebar.ts`
- Modify: `components/layout/Sidebar.tsx`, `components/table/DataTable.tsx` (`loading`, `emptyAction`), `App.tsx` (bungkus halaman dengan `ErrorBoundary`), `pages/TransactionsPage.tsx`, `BillsPage.tsx` (empty state ber-CTA), `styles.css` (`prefers-reduced-motion`)
- Test: `tests/ui/sidebar.test.tsx`, `tests/ui/error-boundary.test.tsx`, `tests/table/data-table-states.test.tsx`

**Interfaces — Produces:**
```ts
// stores/sidebar.ts
export function defaultCollapsed(viewportWidth: number): boolean;   // < 1440 → true
export const useSidebar: { collapsed: boolean; toggle(): void };    // disimpan di localStorage 'kerabat.sidebar'
// DataTable: prop `loading?: boolean` (aria-busy="true" + baris skeleton sebanyak pageSize), `emptyAction?: ReactNode`
```

Aturan: sidebar tertutup = lebar 64 px, hanya ikon; setiap tombol ikon punya `aria-label` dan `title` (tooltip) berisi nama menu; tombol pengatur lebar `aria-label="Kecilkan menu"` / `"Perluas menu"`; status cadangan dan tombol kunci tampil sebagai ikon dengan `title`. `ErrorBoundary`: bila halaman melempar galat, tampil kartu "Terjadi kesalahan pada halaman ini" + tombol **Muat ulang halaman** (mengatur ulang boundary) sementara sidebar tetap bekerja; galat dicatat `console.error` (tanpa jaringan). Empty state: Transaksi kosong → tombol **Catat uang masuk pertama**; Tagihan kosong → **Tambah tagihan**. `styles.css`: `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }`.

- [ ] **Step 1: Tes** — `sidebar.test.tsx`: `defaultCollapsed(1280) === true`, `defaultCollapsed(1440) === false`; tombol **Kecilkan menu** mengubah lebar ke 64 px (kelas `w-16`), menyisakan tombol bernama `Beranda` (nama aksesibel dari `aria-label`) dan menyimpan `kerabat.sidebar='collapsed'`; **Perluas menu** mengembalikan. `error-boundary.test.tsx`: anak yang melempar → teks `Terjadi kesalahan pada halaman ini` dan tombol **Muat ulang halaman**; klik tombol dengan anak yang sudah tidak melempar → konten kembali; `console.error` dibisukan di tes. `data-table-states.test.tsx`: `loading` → `aria-busy="true"` dan 5 baris skeleton untuk `pageSize={5}`; `rows=[]` dengan `emptyAction` → tombol aksi tampil.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** **Step 4: Jalankan** `npx vitest run tests/ui tests/table tests/renderer tests/copy` → PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(ui): sidebar ringkas, skeleton, error boundary, empty state ber-CTA"`

**Verify:** `npx vitest run tests/ui/sidebar.test.tsx tests/ui/error-boundary.test.tsx tests/table/data-table-states.test.tsx`. **Impacts:** `tests/renderer/app-shell.test.tsx`.

---

## U6.3 E2E tanpa-scroll + tema, dokumentasi, gate akhir 🟡

**Butuh:** semua task V2

**Files:**
- Create: `tests/e2e/layout.spec.ts`
- Modify: `docs/DESIGN_SYSTEM.md` (token terang/gelap, aturan layar penuh, pemakaian `DataTable`, `Modal`), `README.md` (fitur baru), `docs/RELEASE_CHECKLIST.md` (butir uji manual baru)

Tujuan: bukti **piksel nyata** bahwa halaman muat satu layar di kedua tema dan dua resolusi.

- [ ] **Step 1: `tests/e2e/layout.spec.ts`** — meluncurkan aplikasi dengan folder data sementara; menyiapkan data lewat IPC langsung dari halaman (`win.evaluate((a) => (window as any).api.invoke(...))`): `business:setup` (isi alamat/telepon via `business:updateProfile`), satu rekening kas, 45 transaksi pada tanggal berbeda, satu faktur dan satu tagihan (jatuh tempo lewat dan segera), dua aset, satu anggaran. Lalu:

```ts
const SIZES = [{ w: 1366, h: 768 }, { w: 1920, h: 1080 }];
const THEMES = ['light', 'dark'] as const;
const PAGES = ['Beranda', 'Uang Masuk & Keluar', 'Tagihan', 'Kas & Rekening', 'Aset & Anggaran', 'Laporan', 'Cadangan Data', 'Pengaturan'];

for (const size of SIZES) for (const theme of THEMES) for (const name of PAGES) {
  test(`tanpa scroll halaman: ${name} @${size.w}x${size.h} ${theme}`, async () => {
    // set ukuran: app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s.w, s.h), size)
    // set tema: win.evaluate((t) => { localStorage.setItem('kerabat.theme', t); document.documentElement.dataset.theme = t; }, theme)
    // klik menu: win.getByRole('button', { name: new RegExp(name.replace(/&/g, '&')) }).click()
    // 1) dokumen tidak bergulir: scrollingElement.scrollHeight - clientHeight <= 1
    // 2) kontainer <main> tidak bergulir kecuali pengecualian DV-5 (Laporan → tab Laba Rugi/Posisi Keuangan/Arus Uang, dan isi modal)
    // 3) tangkapan layar ke test-results/layout-<tema>-<WxH>-<halaman>.png (untuk tinjauan manual, tidak dibandingkan piksel)
  });
}
```

  Tambahan: satu tes kecil memastikan `getComputedStyle(document.body).backgroundColor` berbeda antara tema (`rgb(248, 250, 252)` terang vs `rgb(11, 17, 32)` gelap), dan satu tes memastikan memilih **Gelap** di Pengaturan menyimpan pilihan sehingga setelah aplikasi dibuka ulang `data-theme="dark"` tetap terpasang.
  Pada halaman Laporan, verifikasi tab datar (Tagihan, Anggaran) tidak bergulir dan tab berhierarki hanya bergulir **di dalam kartu** (`document` tetap tidak bergulir).
- [ ] **Step 2: Jalankan** `npm run build` lalu `npx playwright test tests/e2e/layout.spec.ts`. Bila ada halaman yang bergulir, perbaiki **halamannya** (tinggi baris, jumlah kartu, `fit`), bukan asersinya.
- [ ] **Step 3: Dokumentasi** — `DESIGN_SYSTEM.md`: ganti bagian warna dengan tabel token terang/gelap (V2 INDEX §3), tambah bagian "Layar penuh" (DV-5), "Tabel" (`DataTable`: sort, cari, paginasi otomatis, mode klien/server), "Modal". `README.md`: tambahkan tema, profil usaha, kop laporan. `RELEASE_CHECKLIST.md` tambah: ☐ ganti tema Terang/Gelap/Ikuti perangkat dan semua halaman terbaca jelas; ☐ unggah logo, simpan profil, ekspor PDF dan Excel — kop memuat logo, nama, alamat, kontak; ☐ di layar 1366×768 asli tidak ada scrollbar halaman pada Beranda, Transaksi, Tagihan, Kas, Aset, Cadangan, Pengaturan; ☐ ubah ukuran jendela hingga 1280×720 dan tata letak tidak rusak.
- [ ] **Step 4: Gate akhir (sekali)** — `npx vitest run` penuh, `npm run typecheck`, `npm run build`, `npx playwright test tests/e2e` (smoke + layout), `npm run pack`. Semua hijau.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "test(e2e): bukti tanpa scroll dan tema; dokumentasi V2"`

**Verify:** `npx playwright test tests/e2e/layout.spec.ts`. **Impacts:** `tests/e2e/smoke.spec.ts` (selektor menu berubah bila ada; jalankan sekali di gate akhir).

**Gate Akhir:** V2 INDEX §5.
