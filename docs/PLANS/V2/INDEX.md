# INDEX Rencana Lanjutan V2 — Tema, Profil Usaha, Layar Penuh, Tabel Pintar

> **Untuk agen AI pelaksana:** protokol hemat token V1 (`docs/PLANS/INDEX.md` §1) **tetap berlaku** (baca seperlunya, jangan ulang pekerjaan, uji hanya yang terdampak, TDD, satu task satu commit, tanpa jam sistem di service). Baca bagian 1–4 file ini + **satu** blok task Anda di `tasks/`. Catat progres di `docs/PLANS/V2/PROGRESS.md`. Sub-skill: `superpowers:subagent-driven-development` atau `superpowers:executing-plans`.

**Goal:** Aplikasi mendukung tema terang/gelap, profil usaha (nama, alamat, kontak, logo) yang dipakai sebagai kop laporan, serta tata letak yang memenuhi layar tanpa scroll halaman, dengan tabel yang punya urut, cari, dan paginasi otomatis.

**Architecture:** Warna berpindah dari hex tetap ke token CSS semantik (variabel RGB) yang dipetakan Tailwind, sehingga tema = pergantian `data-theme` pada `<html>`. Tata letak memakai shell setinggi layar (`h-screen`) dengan area konten `min-h-0`; tabel memakai komponen `DataTable` tunggal yang menghitung jumlah baris dari tinggi kontainer. Profil usaha disimpan di tabel `businesses` (migrasi 005) dan dibawa ke ekspor laporan lewat satu objek profil.

**Tech Stack:** Sama dengan V1 (Electron, React, Tailwind v3, zod, vitest, Playwright). Tidak ada dependensi baru.

---

## 1. Keputusan Desain (DV)

| ID | Keputusan | Alasan |
|---|---|---|
| DV-1 | Token **semantik** CSS (`--c-*` berisi kanal RGB) + Tailwind `rgb(var(--c-x) / <alpha-value>)`. Nama warna lama (`navy`, `sage`, `slate-*`) **dihapus** lewat codemod dan dijaga tes. | `navy` dipakai sekaligus sebagai warna teks dan latar tombol; tidak dapat dibalik untuk mode gelap tanpa memisahkan perannya. Modifier alpha (`/55`, `/15`) tetap berfungsi. |
| DV-2 | Preferensi tema `system` \| `light` \| `dark` (bawaan `system`), disimpan di `localStorage` kunci `kerabat.theme`, diterapkan di `main.tsx` **sebelum** render pertama. | Preferensi tampilan per komputer; tidak perlu skema DB; bebas kilatan karena CSP melarang skrip inline. |
| DV-3 | Perbaikan kontras (AA 4,5:1) pada tema terang: tombol hijau memakai `accent` = `#047857` (bukan `#059669`, yang hanya 3,77:1 dengan teks putih); teks sekunder `fg-muted` digelapkan dari `#64748B` ke `#526277` (di atas `surface-2` hanya 4,37:1); teks status success/warning digelapkan. Tes kontras menegakkan semua pasangan di kedua tema. |
| DV-4 | Logo disimpan sebagai **data URL** PNG/JPEG di `businesses.logo_data` (maks 256×256 px, ≤ 300 KB), plus kolom `email`. Migrasi 005. | Ikut cadangan/pemulihan otomatis; PDFKit dan ExcelJS menerima PNG/JPEG langsung. |
| DV-5 | "Tanpa scroll" = target layar ≥ 1280×720: shell `h-screen`, tiap halaman muat satu layar; tabel menyesuaikan jumlah baris dengan tinggi tersedia lalu paginasi. Pengecualian terdokumentasi: laporan **berhierarki** (Laba Rugi, Posisi Keuangan, Arus Uang) dan isi modal panjang boleh scroll **di dalam kartunya**. Di bawah 1280×720 shell boleh scroll sebagai pengaman. | Laporan berhierarki tidak bisa dipaginasi tanpa merusak keterbacaan. |
| DV-6 | Satu komponen `DataTable` dengan dua mode: **klien** (≤ 500 baris: rekening, aset, anggaran, tagihan, aging, periode, COA) dan **server** (transaksi dan jurnal: `limit/offset/q/sort` di service). | Daftar transaksi/jurnal bisa puluhan ribu; menyortir hanya halaman yang termuat akan menyesatkan. |
| DV-7 | Kop laporan = objek `BusinessHeader { name, address, phone, email, logoDataUrl }` dari profil: layar, Excel (gambar + sel gabungan), dan PDF (logo kiri, teks kanan). Profil kosong → hanya nama. | Satu sumber kebenaran kop. |
| DV-8 | Tahun buku (`fiscal_year_start`) **tidak** dapat diubah dari form profil (mengubahnya setelah ada data merusak periode). Hanya dibaca. | Hindari korupsi laporan. |

## 2. Global Constraints

- Semua teks UI berbahasa owner (glosarium V1 INDEX §5); istilah teknis hanya di halaman lanjutan.
- Target viewport utama 1366×768 dan 1920×1080; minimum 1280×720.
- Kontras teks ≥ 4,5:1 di **kedua** tema (diuji otomatis).
- Tidak ada warna hex atau kelas warna lama di `src/renderer/src` selain `theme/tokens.css` (dijaga tes).
- Tidak ada pemanggilan jaringan; logo hanya lewat berkas lokal yang dipilih pengguna.
- Perubahan skema hanya lewat migrasi baru `005_*.sql` (jangan ubah 001–004).

## 3. Kontrak Bersama

```ts
// src/renderer/src/theme/theme.ts
export type ThemePref = 'system' | 'light' | 'dark';
export function resolveTheme(pref: ThemePref, systemPrefersDark: boolean): 'light' | 'dark';
export function applyTheme(pref: ThemePref): 'light' | 'dark';        // set <html data-theme>, color-scheme, simpan localStorage
export function loadThemePref(): ThemePref;                            // bawaan 'system'
export const useTheme: UseBoundStore<{ pref: ThemePref; resolved: 'light'|'dark'; setPref(p: ThemePref): void }>;

// src/renderer/src/lib/table-model.ts  (murni)
export interface TableQuery<T> { search?: string; searchText?: (r: T) => string; sort?: { key: string; dir: 'asc' | 'desc' };
  sortValue?: (key: string, r: T) => string | number; page: number; pageSize: number }
export function applyTable<T>(rows: T[], q: TableQuery<T>): { rows: T[]; total: number; pageCount: number; page: number };
export function fitRows(height: number, rowHeight: number, reserved: number, min?: number): number;   // min bawaan 3

// src/renderer/src/components/table/DataTable.tsx
export interface Column<T> { key: string; header: string; align?: 'left' | 'right'; width?: string; sortable?: boolean;
  sortValue?: (r: T) => string | number; cell: (r: T) => ReactNode }
export interface DataTableProps<T> { caption: string; columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string;
  mode?: 'client' | 'server'; searchText?: (r: T) => string; defaultSort?: { key: string; dir: 'asc'|'desc' };
  pageSize?: number | 'fit'; emptyText: string; toolbar?: ReactNode;
  server?: { total: number; page: number; sort?: {key:string;dir:'asc'|'desc'}; search: string;
             onChange(q: { page: number; pageSize: number; sort?: {key:string;dir:'asc'|'desc'}; search: string }): void } }

// src/shared/types.ts (tambahan)
export interface BusinessHeader { name: string; address: string | null; phone: string | null; email: string | null; logoDataUrl: string | null }
```

Token warna (kanal RGB; sumber tunggal `src/renderer/src/theme/tokens.css`):

| Token | Terang | Gelap |
|---|---|---|
| `background` | 248 250 252 | 11 17 32 |
| `surface` | 255 255 255 | 17 24 39 |
| `surface-2` | 241 245 249 | 30 41 59 |
| `line` / `divider` | 226 232 240 / 241 245 249 | 51 65 85 / 30 41 59 |
| `fg` | 15 23 42 | 241 245 249 |
| `fg-muted` | 82 98 119 | 148 163 184 |
| `fg-subtle` | 71 85 105 | 203 213 225 |
| `primary` / `primary-hover` / `on-primary` | 15 23 42 / 2 6 23 / 255 255 255 | 241 245 249 / 226 232 240 / 15 23 42 |
| `hero` / `on-hero` | 15 23 42 / 255 255 255 | 30 41 59 / 241 245 249 |
| `accent` / `accent-hover` / `on-accent` | 4 120 87 / 6 95 70 / 255 255 255 | 16 185 129 / 52 211 153 / 5 46 36 |
| `accent-fg` (teks hijau di atas surface) | 4 120 87 | 52 211 153 |
| `status-success/warning/error/info` (isi, dengan alpha) | 34 197 94 / 234 179 8 / 239 68 68 / 14 165 233 | sama |
| `status-*-fg` (teks; success / warning / error / info) | 22 101 52 / 146 64 14 / 185 28 28 / 3 105 161 | 74 222 128 / 252 211 77 / 252 165 165 / 125 211 252 |
| `scrim` | 2 6 23 | 0 0 0 |

Tabel pemetaan codemod (lama → baru; dipakai U1.1):

| Lama | Baru |
|---|---|
| `text-navy` | `text-fg` |
| `bg-navy` + `text-white` (satu `className`) | `bg-primary text-on-primary` |
| `hover:bg-navy-hover` | `hover:bg-primary-hover` |
| `bg-navy/55`, `bg-navy/...` pada overlay | `bg-scrim/55` |
| `border-navy`, `hover:border-navy`, `focus:border-navy`, `focus-within:border-navy` | `…border-fg` |
| `bg-sage` + `text-white` | `bg-accent text-on-accent` |
| `hover:bg-sage-dark` | `hover:bg-accent-hover` |
| `text-sage-dark`, `text-sage` | `text-accent-fg` |
| `bg-sage/10`, `border-sage…` | `bg-accent/10`, `border-accent…` |
| `text-slate-secondary` / `text-slate-subtle` | `text-fg-muted` / `text-fg-subtle` |
| `border-slate-border` | `border-line` |
| `border-slate-divider`, `bg-slate-divider` | `border-divider`, `bg-divider` |
| `text-status-error` (dst. warning/success/info) | `text-status-error-fg` |
| `text-[#B45309]`, `text-[#B91C1C]`, `text-[#15803D]`, `text-[#0369A1]` | `text-status-warning-fg`, `…error-fg`, `…success-fg`, `…info-fg` |
| `text-white` di kartu hero | `text-on-hero`; `bg-navy` pada hero | `bg-hero` |
| literal hex pada grafik | `rgb(var(--c-accent))`, `rgb(var(--c-line))` |

## 4. Peta Task

Bobot: 🟢 ringan · 🟡 standar · 🔴 kritis.

| ID | Judul | Butuh | Bobot | File task |
|---|---|---|---|---|
| U1.1 | Token tema, pemetaan Tailwind, codemod, guard warna | — | 🔴 | `U1-U2-theme-profile.md` |
| U1.2 | ThemeStore, pemilih tema, tes kontras | U1.1 | 🟡 | idem |
| U2.1 | Migrasi 005, profil + logo di `BusinessService`, IPC | — | 🟡 | idem |
| U2.2 | Halaman Pengaturan: Profil Usaha, Tampilan; Header memakai profil | U1.2, U2.1 | 🟡 | idem |
| U3.1 | Shell setinggi layar, `PageContainer`, `fitRows`, `applyTable` | U1.1 | 🟡 | `U3-U4-layout-tables.md` |
| U3.2 | `DataTable` (klien + server) | U3.1 | 🔴 | idem |
| U3.3 | Pakai `DataTable`: Transaksi, Tagihan, Kas, Aset, Anggaran | U3.2 | 🟡 | idem |
| U3.4 | Pakai `DataTable`: Akuntansi Lanjutan + laporan datar | U3.2 | 🟡 | idem |
| U4.1 | Dashboard layar penuh tanpa scroll | U3.1 | 🟡 | idem |
| U5.1 | Kop laporan dari profil (layar, Excel, PDF) | U2.1 | 🔴 | `U5-U6-reports-polish.md` |
| U6.1 | `Modal` bersama (jebakan fokus, Esc, ukuran seragam) | U3.3, U4.1 | 🟡 | idem |
| U6.2 | Pengerasan UX: sidebar ringkas, skeleton, ErrorBoundary, empty state ber-CTA | U6.1 | 🟡 | idem |
| U6.3 | E2E tanpa-scroll + tema, dokumentasi, gate akhir | semua | 🟡 | idem |

**Paralelisme aman:** U1.1 → {U1.2, U3.1}; U2.1 ‖ U1.1 (berkas terpisah); U3.3 ‖ U3.4 ‖ U4.1 ‖ U5.1 setelah prasyaratnya; U6.1 menyentuh banyak berkas modal sehingga dijalankan **setelah** U3.3/U4.1 selesai dan tidak paralel dengan task lain. Dua agen tidak boleh menyentuh berkas yang sama; `App.tsx`, `Sidebar.tsx`, dan `tokens.css` hanya diubah oleh task yang menamainya.

## 5. Phase Gate (satu kali per fase)

| Fase | Perintah | Hasil wajib |
|---|---|---|
| U1 | `npx vitest run tests/theme tests/copy` lalu `npm run typecheck` | hijau |
| U2 | `npx vitest run tests/business tests/settings` lalu `npm run typecheck` | hijau |
| U3 | `npx vitest run tests/table tests/renderer` lalu `npm run typecheck` | hijau |
| U4 | `npx vitest run tests/renderer/dashboard*` lalu `npm run typecheck` | hijau |
| U5 | `npx vitest run tests/reports` lalu `npm run typecheck` | hijau |
| Akhir | `npx vitest run` (sekali) + `npm run build` + `npx playwright test tests/e2e` | hijau |

## 6. Template Brief Subagent

```text
Kerjakan task <ID> pada D:\DEV\DashboardKeuangan.
Baca: docs/PLANS/V2/INDEX.md bagian 1-4, blok <ID> di docs/PLANS/V2/tasks/<file>.md, dan file yang tercantum di Files/Consumes.
Baca docs/PLANS/V2/PROGRESS.md; bila <ID> sudah [x], berhenti.
Ikuti TDD persis. Jalankan hanya Verify dan Impacts task ini.
Selesai: commit, centang PROGRESS.md, satu baris hasil. Laporkan hash commit dan hasil tes (maks 5 baris).
```
