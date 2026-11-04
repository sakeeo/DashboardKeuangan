# INDEX Rencana Implementasi Detail — Kerabat Finance Desktop

> **Untuk agen AI pelaksana:** baca bagian 1–5 file ini, lalu **hanya blok task Anda** di file `tasks/T<fase>-*.md`. Jangan membuka dokumen lain kecuali sebuah task menyebut bagian spesifiknya. Sub-skill wajib: `superpowers:subagent-driven-development` (disarankan) atau `superpowers:executing-plans`. Langkah memakai checkbox (`- [ ]`).

**Goal:** Membangun aplikasi akuntansi desktop offline untuk owner UMKM (Windows), dengan mesin jurnal double-entry yang selalu seimbang dan antarmuka berbahasa sehari-hari.

**Architecture:** Electron (main/preload/renderer terisolasi) + `better-sqlite3`. Service berlapis di main process, satu-satunya sumber kebenaran adalah `journal_entries` + `journal_lines`. Renderer React memanggil service lewat IPC bertipe (zod).

**Tech Stack:** Electron, electron-vite, React, TypeScript, Tailwind v3, zod, zustand, TanStack Query, Recharts, ExcelJS, PDFKit, vitest, Testing Library, electron-builder.

Rencana ini menggantikan `P.1.md`–`P.8.md` (sudah dihapus; riwayatnya ada di git). Bila dokumen lain bertentangan, **bagian 3 file ini menang**.

---

## 1. Protokol Eksekusi Hemat (WAJIB)

1. **Baca seperlunya.** Konteks per task = bagian 1–5 INDEX + blok task + file yang tercantum di `Files`/`Consumes`. Dilarang membaca ulang PRD/ARCHITECTURE/DATABASES. Bila butuh potongan dokumen, task menyebut judul bagian dan jumlah barisnya.
2. **Jangan ulang pekerjaan.** Awal sesi: baca `PLANS/PROGRESS.md`. Lewati task yang sudah `[x]`. Setelah task selesai: centang, tulis satu baris (hash commit, perintah tes yang dijalankan, hasil). Jangan menjalankan ulang tes task yang sudah lulus, kecuali file yang berubah tercantum di `Impacts` task berikutnya.
3. **Uji hanya yang terdampak.** Setiap task punya `Verify` (satu berkas tes) dan `Impacts` (berkas tes lain yang wajib ikut jalan karena file bersama berubah). Perintah tes selalu berupa `npx vitest run <path>`; dilarang `npm test` penuh di tengah fase. Cek tipe penuh (`npm run typecheck`) dan tes satu direktori fase hanya di **Phase Gate**.
4. **Tulis tes dulu (TDD)** untuk logika uang dan jurnal. Tes UI cukup untuk logika murni dan validasi form; jangan membuat tes E2E per task (E2E hanya sekali di T8.7).
5. **Satu task = satu commit.** Pesan commit berbahasa normal (bukan gaya caveman). Task selesai hanya jika `Verify` hijau dan `git status` bersih.
6. **Tanpa jam sistem di service.** Tanggal (`today`, `date`) selalu masuk sebagai argumen supaya tes deterministik. Hanya lapisan IPC yang memanggil `new Date()`.
7. **Pilih model sesuai bobot:** 🟢 ringan = model kecil/effort rendah cukup; 🟡 standar; 🔴 kritis = model terkuat (mesin akuntansi, laporan, pemulihan data).
8. **Paralel hanya bila aman** (bagian 7). Dua agen tidak boleh menyentuh file yang sama. Pakai worktree terpisah untuk agen paralel.
9. **Mode komunikasi:** project memakai `ultracave` (`.caveman.json`). Teks yang ditulis ke file, komentar kode, dan commit tetap bahasa normal.

---

## 2. Global Constraints

- Platform: Windows 10/11 x64; Node.js v20+; Electron sandbox `contextIsolation: true`, `nodeIntegration: false`.
- Offline penuh: **tidak boleh** ada CDN/font/URL eksternal di aplikasi (font lewat paket `@fontsource/*`).
- Uang: `INTEGER` Rupiah penuh, tidak ada desimal/float. Format tampilan lewat `formatIDR`.
- Tanggal: string `YYYY-MM-DD`; waktu: ISO 8601. Periode: `YYYY-MM`.
- Satu bisnis per database. Seluruh query diberi filter `business_id`.
- Jurnal `POSTED` tidak boleh di-UPDATE/DELETE (dijaga trigger DB + service). Koreksi hanya lewat jurnal pembalik.
- Semua laporan dan dashboard dihitung dari jurnal, tidak pernah dari tabel `transactions`/`invoices`/`bills`.
- Target kinerja: laporan L/R & Neraca untuk 10.000 jurnal < 500 ms; render transaksi < 100 ms; cold start < 2,5 s.
- Cakupan tes minimal 95% line pada `src/main/services/accounting/**`.
- Desain visual: `docs/DESIGN_SYSTEM_V2.md` (satu-satunya aturan tampilan) dan `docs/mockups/dashboard6-glass.html` (rujukan visual).

---

## 3. Keputusan & Koreksi Dokumen

| ID | Temuan di dokumen lama | Keputusan (berlaku) |
|---|---|---|
| D-1 | PRD memakai kode 1300/2100/3100; DATABASES memakai 1301/2101/3101. | Pakai **DATABASES §5** (1301 Piutang, 2101 Utang, 3101 Modal, 3201 Prive, 3301 Laba Ditahan). |
| D-2 | ARCHITECTURE/TESTING menyebut status `REVERSED_ENTRY`; skema DB hanya `POSTED`/`REVERSED`. Laporan "hanya POSTED" membuat pembalikan menghitung ganda. | Jurnal asli → `REVERSED`. Jurnal pembalik → `POSTED` (tertaut di `journal_entry_reversals`). Semua laporan menghitung status `IN ('POSTED','REVERSED')` (`COUNTED_JOURNAL`), sehingga pasangan asli+pembalik net nol (INV-5). |
| D-3 | P.1 meminta migrasi 002 menanam COA, tetapi `accounts.business_id` wajib. | COA dan kategori ditanam saat `BusinessService.setup()` dari `src/main/database/seed/*.ts`, bukan migrasi. |
| D-4 | P.1 menyebut 17 tabel. DDL sebenarnya 26 tabel (termasuk `schema_migrations`). | DoD: 26 tabel. |
| D-5 | Status faktur/tagihan tidak punya pembatalan. | Tambah nilai teks `VOID` (kolom tanpa CHECK). Dikecualikan dari total piutang/utang. |
| D-6 | `transactions.transaction_type` hanya 4 nilai. | Tambah `CAPITAL` dan `DRAWING` (kolom tanpa CHECK). |
| D-7 | Seed COA tidak punya akun laba/rugi pelepasan aset. | Tambah 7201 Keuntungan Pelepasan Aset (REVENUE, INVESTING) dan 8201 Kerugian Pelepasan Aset (EXPENSE, INVESTING). Total seed = **30 akun**. |
| D-8 | 1502/1504 (akumulasi penyusutan) berklasifikasi NONE merusak klasifikasi arus kas saat pelepasan. | Ubah keduanya menjadi `INVESTING` di seed. |
| D-9 | PRD butuh Aset & Anggaran, mockup hanya 7 menu. | Tambah menu ke-8 "Aset & Anggaran". |
| D-10 | ARCHITECTURE menaruh service datar; TESTING menargetkan `services/accounting/`. | Engine, ledger, reversal, account, period di `src/main/services/accounting/`; service lain datar di `src/main/services/`. |
| D-11 | PRD butuh rekonsiliasi (cleared) tetapi DDL tidak punya kolom. | Migrasi `003_reconciliation.sql` membuat tabel `reconciliation_marks` (karena `journal_lines` immutable). |
| D-12 | Folder bukan repo git. | T1.1 menjalankan `git init`. |
| D-14 | Plan memakai `ensure-abi` untuk membangun ulang `better-sqlite3` per ABI Node/Electron. | `better-sqlite3` terpasang membawa prebuild **N-API** (`prebuilds/win32-x64.node`) yang sama untuk Node dan Electron; rebuild tidak diperlukan. Skrip `ensure-abi` tidak dipanggil lagi, `electron-builder.yml` memakai `npmRebuild: false`, dan `check-pack` memeriksa `prebuilds/win32-x64.node`. |
| D-13 | Tidak ada pembulatan aturan umur piutang. | Aging berdasar hari **lewat jatuh tempo**: `BELUM_JATUH_TEMPO`, `0-30`, `31-60`, `61-90`, `>90`. |

---

## 4. Kontrak Bersama

Semua task memakai nama persis di bawah. Jangan menamai ulang.

```ts
// src/shared/types.ts
export type Rupiah = number;      // integer >= 0 kecuali disebut "delta"
export type IsoDate = string;     // 'YYYY-MM-DD'
export interface Ctx { businessId: string; userId: string | null }
export type SourceModule = 'TRANSACTION' | 'INVOICE' | 'BILL' | 'SETTLEMENT' | 'DEPRECIATION' | 'CLOSING' | 'MANUAL';
export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
export type CashFlowActivity = 'OPERATING' | 'INVESTING' | 'FINANCING' | 'NONE';
export interface JournalLineInput { accountId: string; debit: Rupiah; credit: Rupiah; description?: string }
export interface JournalEntryInput {
  businessId: string; date: IsoDate; description: string; sourceModule: SourceModule;
  transactionId?: string | null; createdBy?: string | null;
}
export interface PostedJournal { id: string; journalNumber: string }
export interface IpcResponse<T> { success: boolean; data?: T; error?: { code: string; message: string; details?: unknown } }
```

```ts
// src/shared/errors.ts
export type ErrorCode =
  | 'UNBALANCED_JOURNAL_ERROR' | 'MIN_LINES' | 'NEGATIVE_AMOUNT' | 'INVALID_AMOUNT' | 'PERIOD_LOCKED'
  | 'ACCOUNT_NOT_FOUND' | 'ACCOUNT_INACTIVE' | 'DUPLICATE_ACCOUNT_CODE' | 'INVALID_ACCOUNT_CODE'
  | 'SYSTEM_ACCOUNT_PROTECTED' | 'ALREADY_REVERSED' | 'NOT_REVERSIBLE' | 'OVERPAYMENT_NOT_ALLOWED'
  | 'SAME_ACCOUNT_TRANSFER' | 'CATEGORY_TYPE_MISMATCH' | 'OPENING_BALANCE_UNBALANCED'
  | 'OPENING_BALANCE_EXISTS' | 'HAS_OUTSTANDING_BALANCE' | 'INVALID_DOCUMENT_STATE' | 'BUSINESS_EXISTS'
  | 'VALIDATION_ERROR' | 'NOT_FOUND' | 'BACKUP_INVALID' | 'AUTH_FAILED' | 'AUTH_LOCKED' | 'INTERNAL';
export class AppError extends Error {
  constructor(public readonly code: ErrorCode, message: string, public readonly details?: unknown) {
    super(message);
    this.name = 'AppError';
  }
}
```

**Pola service (semua fase):**
- Kelas dengan `constructor(private readonly db: Database.Database)`; dependensi antar-service lewat konstruktor kedua (`new TransactionService(db, engine)`).
- Metode penulis menerima `ctx: Ctx` sebagai argumen pertama, dibungkus `this.db.transaction(() => { ... })()`. Transaksi bersarang aman (savepoint).
- Metode pembaca menerima `ctx` dan tanggal sebagai argumen; tidak membaca jam.
- `newId()` = `crypto.randomUUID()` dari `src/main/utils/id.ts`.
- Fragmen SQL bersama di `src/main/database/sql.ts`: `export const COUNTED_JOURNAL = "je.status IN ('POSTED','REVERSED')"`.
- Penomoran dokumen lewat `nextNumber()` di `src/main/utils/numbering.ts` (didefinisikan T1.4).

**Pola IPC:** tiap domain punya `src/shared/ipc/<domain>.ts` (objek endpoint zod) dan `src/main/ipc/<domain>.ipc.ts` (registrasi). `src/shared/ipc/index.ts` menggabungkan: `export const api = { ...coreApi, ...transactionApi, ... }`. Tipe: `ApiChannel = keyof typeof api`, `InOf<E>` (tipe kiriman klien, `z.input`), `ParsedOf<E>` (tipe handler, `z.output`), `OutOf<E>` (didefinisikan T1.5).

**Fixture tes:** `tests/helpers/db.ts` → `createTestDb()` (SQLite `:memory:` + migrasi) dan `makeBusiness(db)` → `{ ctx: Ctx; acc: Record<string, string> }` (`acc['1101']` = id akun kode 1101). Fase 3 menambah `tests/helpers/fixtures.ts`.

---

## 5. Glosarium UI (Bahasa Owner)

Teks yang tampil di layar utama memakai kolom kanan. Istilah akuntansi hanya di halaman "Akuntansi Lanjutan" (Laporan).

| Istilah teknis | Tampil di UI |
|---|---|
| Income / Pemasukan | Uang Masuk |
| Expense / Pengeluaran | Uang Keluar |
| Laba bersih | Laba bersih |
| Kas & Bank | Uang Anda Sekarang |
| Piutang | Tagihan ke pelanggan (belum dibayar) |
| Utang usaha | Tagihan dari pemasok (harus dibayar) |
| Settlement | Pembayaran / Tandai Lunas |
| Reversal | Batalkan catatan |
| Posting jurnal | Simpan (jurnal dibuat otomatis) |
| Prive | Ambil uang pribadi |
| Setoran modal | Tambah modal |
| Backup | Cadangan data |

---

## 6. Peta Task

Bobot: 🟢 ringan · 🟡 standar · 🔴 kritis.

| ID | Judul | Butuh | Bobot |
|---|---|---|---|
| **T1** | **Fondasi** — `tasks/T1-foundation.md` | | |
| T1.1 | Scaffold proyek, git, konfigurasi build/tes | — | 🟢 |
| T1.2 | Koneksi SQLite, migrator, skrip ABI, helper tes | T1.1 | 🟡 |
| T1.3 | Migrasi skema 26 tabel + trigger immutabilitas | T1.2 | 🔴 |
| T1.4 | Util bersama, seed COA, `BusinessService.setup` | T1.3 | 🟡 |
| T1.5 | Kerangka IPC bertipe + preload + router | T1.2 | 🟡 |
| T1.6 | Shell renderer, token desain, halaman cek koneksi | T1.5 | 🟡 |
| **T2** | **Mesin Akuntansi** — `tasks/T2-accounting-engine.md` | | |
| T2.1 | `AccountService` (COA) | T1.4 | 🟡 |
| T2.2 | `PeriodService` (buka/kunci periode) | T1.4 | 🟡 |
| T2.3 | `AccountingEngine` (validasi + posting atomik) | T2.1, T2.2 | 🔴 |
| T2.4 | `LedgerService` (buku besar, neraca saldo) | T2.3 | 🔴 |
| T2.5 | `ReversalService` | T2.3 | 🔴 |
| T2.6 | Suite invarian + gate cakupan | T2.4, T2.5 | 🟡 |
| **T3** | **Kas & Transaksi** — `tasks/T3-cash-transactions.md` | | |
| T3.1 | `FinancialAccountService` + fixture | T2.6 | 🟡 |
| T3.2 | `OpeningBalanceService` | T3.1 | 🟡 |
| T3.3 | `TransactionService.create` (masuk/keluar/transfer) | T3.1 | 🔴 |
| T3.4 | `TransactionService.reverse` + `list` | T3.3 | 🟡 |
| T3.5 | Rekonsiliasi (migrasi 003 + service) | T3.1 | 🟡 |
| T3.6 | Container service, IPC domain T3, UI kit bersama | T3.2, T3.4, T3.5 | 🟡 |
| T3.7 | UI Onboarding | T3.6 | 🟡 |
| T3.8 | UI Catat Uang Masuk/Keluar + daftar transaksi | T3.6 | 🟡 |
| **T4** | **Piutang & Utang** — `tasks/T4-receivables-payables.md` | | |
| T4.1 | `PartyService` + helper billing bersama | T3.6 | 🟢 |
| T4.2 | `InvoiceService` | T4.1 | 🔴 |
| T4.3 | `BillService` | T4.1 | 🔴 |
| T4.4 | `SettlementService` | T4.2, T4.3 | 🔴 |
| T4.5 | Overdue + aging | T4.4 | 🟡 |
| T4.6 | IPC domain T4 | T4.5 | 🟡 |
| T4.7 | UI Tagihan (piutang & utang) | T4.6 | 🟡 |
| **T5** | **Modal, Aset, Anggaran** — `tasks/T5-equity-assets-budget.md` | | |
| T5.1 | `EquityService` (modal & prive) | T3.6 | 🟡 |
| T5.2 | `AssetService` + penyusutan | T3.6 | 🔴 |
| T5.3 | Pelepasan aset | T5.2 | 🟡 |
| T5.4 | `BudgetService` | T3.6 | 🟡 |
| T5.5 | IPC domain T5 | T5.1, T5.3, T5.4 | 🟢 |
| T5.6 | UI Aset & Anggaran + Modal/Prive | T5.5 | 🟡 |
| **T6** | **Laporan** — `tasks/T6-reports.md` | | |
| T6.1 | Laba Rugi + util periode bersama | T3.6 | 🔴 |
| T6.2 | Neraca | T6.1 | 🔴 |
| T6.3 | Arus Kas metode langsung | T6.1 | 🔴 |
| T6.4 | Tutup buku tahunan | T6.2 | 🔴 |
| T6.5 | Ekspor Excel | T6.3 | 🟡 |
| T6.6 | Ekspor PDF | T6.3 | 🟡 |
| T6.7 | IPC domain T6 + akuntansi lanjutan | T6.4, T6.5, T6.6 | 🟡 |
| T6.8 | UI Laporan | T6.7 | 🟡 |
| **T7** | **Dashboard** — `tasks/T7-dashboard.md` | | |
| T7.1 | `DashboardService` + tes kinerja | T4.5, T5.4, T6.1 | 🔴 |
| T7.2 | UI Dashboard (acuan `dashboard2.html`) | T7.1, T3.8 | 🟡 |
| T7.3 | Navigasi global, shortcut, guard istilah | T7.2 | 🟢 |
| **T8** | **Keamanan, Backup, Rilis** — `tasks/T8-hardening-release.md` | | |
| T8.1 | `BackupService.create` | T1.4 | 🔴 |
| T8.2 | Verifikasi + pemulihan | T8.1 | 🔴 |
| T8.3 | Cadangan otomatis, retensi, IPC & halaman Cadangan Data | T8.1, T8.2 | 🟡 |
| T8.4 | Kunci aplikasi (PIN) | T1.5 | 🟡 |
| T8.5 | Uji ketahanan crash (INV-9) | T2.6 | 🔴 |
| T8.6 | Installer electron-builder (NSIS) | T7.3, T8.2–T8.4 | 🟡 |
| T8.7 | Smoke test E2E + checklist rilis | T8.6 | 🟡 |

---

## 7. Graf Dependensi & Paralelisme

```text
T1.1 → T1.2 → T1.3 → T1.4 → T2.1 ┐
              └→ T1.5 → T1.6     ├→ T2.3 → T2.4 ┐
                    T1.4 → T2.2 ─┘        └→ T2.5 ┴→ T2.6 → T3.1 → ...
T1.4 → T8.1 → T8.2 → T8.3          (backup bisa jalan paralel sejak T1.4)
T1.5 → T8.4                       (PIN bisa paralel sejak T1.5)
```

Kelompok paralel yang aman (file tidak beririsan):
- **P-a:** T1.5 ‖ T1.3 (setelah T1.2).
- **P-b:** T2.1 ‖ T2.2. Lalu T2.4 ‖ T2.5.
- **P-c:** T3.2 ‖ T3.3 ‖ T3.5 (setelah T3.1).
- **P-d:** Seluruh T4 ‖ seluruh T5 ‖ T6.1 (setelah T3.6), sampai tiap fase menyentuh `src/shared/ipc/index.ts` — tambah baris itu hanya di task IPC (T4.6, T5.5, T6.7) dan gabungkan secara berurutan.
- **P-e:** T8.1, T8.2, T8.4, T8.5 ‖ pekerjaan fase 3–7 (T8.3 menunggu T8.2; T8.6 menunggu T7.3).
- UI (T3.7, T3.8, T4.7, T5.6, T6.8) boleh paralel dengan service fase berikutnya karena hanya bergantung pada IPC.

---

## 8. Phase Gate (satu kali per fase)

| Fase | Perintah | Hasil wajib |
|---|---|---|
| T1 | `npx vitest run tests/database tests/business tests/ipc tests/renderer` lalu `npm run typecheck` lalu `npx electron-vite build` | hijau, build sukses |
| T2 | `npx vitest run tests/accounting --coverage` lalu `npm run typecheck` | hijau, cakupan ≥ 95% |
| T3 | `npx vitest run tests/cash` lalu `npm run typecheck` | hijau |
| T4 | `npx vitest run tests/billing` lalu `npm run typecheck` | hijau |
| T5 | `npx vitest run tests/equity tests/assets tests/budget` lalu `npm run typecheck` | hijau |
| T6 | `npx vitest run tests/reports` lalu `npm run typecheck` | hijau |
| T7 | `npx vitest run tests/dashboard tests/perf tests/copy` lalu `npm run typecheck` | hijau, kinerja < batas |
| T8 | `npx vitest run tests/backup tests/auth tests/reliability` lalu `npm run typecheck` | hijau |
| Rilis | `npm run build:win` lalu `npx playwright test tests/e2e` | sekali di T8.7 |

Setelah gate hijau, catat di PROGRESS dan **jangan** menjalankannya lagi kecuali file lintas-fase berubah.

---

## 9. Template Brief Subagent

```text
Kerjakan task <ID> pada D:\DEV\DashboardKeuangan.
Baca: docs/PLANS/INDEX.md bagian 1-5, blok <ID> di docs/PLANS/tasks/<file>.md, dan file yang tercantum di Files/Consumes. Jangan baca dokumen lain.
Baca docs/PLANS/PROGRESS.md; bila <ID> sudah [x], berhenti.
Ikuti langkah TDD persis. Jalankan hanya Verify dan Impacts task ini.
Selesai: commit, centang PROGRESS.md, tulis satu baris hasil. Laporkan hash commit dan hasil tes (maks 5 baris).
```
