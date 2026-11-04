# UMKM Finance Desktop

Aplikasi desktop akuntansi profesional berbasis **Double-Entry Bookkeeping** yang dirancang khusus untuk pelaku Usaha Mikro, Kecil, dan Menengah (UMKM) di Indonesia. Aplikasi ini mengusung arsitektur **Full Offline Electron**, mengutamakan kedaulatan data finansial, privasi mutlak, serta menjamin keakuratan laporan keuangan berdasarkan standar akuntansi SAK EMKM.

---

## 🚀 Ringkasan Proyek

| Atribut | Keterangan |
|---|---|
| **Platform** | Windows Desktop (x64) |
| **Arsitektur** | **100% Full Offline Desktop**, Modular Monolith |
| **Framework Desktop** | Electron (Context Isolation, Sandboxed Renderer) |
| **Frontend** | React 18 / 19 + TypeScript + Vite |
| **Styling & UI** | Tailwind CSS + shadcn/ui + Lucide Icons (Verdana Health Design System) |
| **Database** | SQLite 3 via `better-sqlite3` (WAL Mode) |
| **Metode Akuntansi** | Double-entry Accounting (Sistem Berpasangan) |
| **Mata Uang** | Indonesian Rupiah (IDR) – Disimpan sebagai `INTEGER` |
| **Konektivitas** | **Full Offline (Zero Telemetry, Zero Cloud Dependency)** |
| **Dev Tooling & AI** | Graphify (Knowledge Graph AST) + Superpowers (TDD, Planning, Verification) |

---

## 🎯 Nilai Utama & Filosofi Desain

1. **100% Full Offline & Berdaulat**  
   Tidak memerlukan koneksi internet, tidak ada login akun cloud, dan tidak ada pengiriman analitik/telemetri ke server luar. Seluruh database dan struk transaksi tersimpan murni di perangkat lokal pengguna (`%AppData%`).
2. **Accounting Engine Sebagai Sumber Kebenaran (*Single Source of Truth*)**  
   Semua ringkasan dasbor, laporan laba rugi, neraca, dan arus kas dihitung secara eksklusif dari `journal_entries` dan `journal_lines` yang telah berstatus `POSTED`. Dokumen transaksi (`transactions`, `invoices`, `bills`) hanya berfungsi sebagai dokumen sumber referensi.
3. **Kepatuhan Prinsip Double-Entry**  
   Setiap transaksi otomatis menghasilkan jurnal seimbang ($\sum\text{Debit} = \sum\text{Kredit}$).
4. **Pengalaman Pengguna Sederhana**  
   Pemilik usaha mencatat transaksi melalui formulir bisnis harian biasa, sementara pembuatan jurnal dilakukan secara otomatis oleh mesin akuntansi.

---

## 📚 Dokumentasi Lengkap (`docs/`)

Seluruh dokumen spesifikasi teknis dan rencana implementasi tersimpan rapi di dalam direktori [**`docs/`**](./docs/):

| Dokumen | Deskripsi |
|---|---|
| [**`docs/PRD.md`**](./docs/PRD.md) | **Product Requirements Document**: Visi produk, profil persona, modul fungsional, NFR, alur pengguna, dan acceptance criteria. |
| [**`docs/ARCHITECTURE.md`**](./docs/ARCHITECTURE.md) | **Arsitektur Sistem**: Desain Modular Monolith, isolasi proses Electron, Single Source of Truth, klasifikasi aktivitas arus kas, dan diagram sekuens. |
| [**`docs/DATABASES.md`**](./docs/DATABASES.md) | **Spesifikasi Basis Data**: Skema DDL SQLite lengkap 17 tabel, konfigurasi PRAGMA WAL, ERD Mermaid, indeks performa, dan seed data COA SAK EMKM. |
| [**`docs/DESIGN_SYSTEM.md`**](./docs/DESIGN_SYSTEM.md) | **Sistem Desain UI/UX**: Palet warna semantik finansial, tipografi angka monospaced (`tabular-nums`), format mata uang IDR terpusat, dan pintasan keyboard desktop. |
| [**`docs/ROADMAP.md`**](./docs/ROADMAP.md) | **Peta Jalan Pengembangan**: Rincian 3 Milestone (M1: Accounting Engine, M2: Business Operations, M3: Reporting & Release). |
| [**`docs/SECURITY.md`**](./docs/SECURITY.md) | **Keamanan & Privasi**: Proteksi isolasi Electron, validasi IPC dengan Zod, parameterised queries, hashing password, dan proteksi Full Offline. |
| [**`docs/TESTING.md`**](./docs/TESTING.md) | **Strategi Pengujian**: 8 Invarian matematika akuntansi wajib uji, pengujian unit mesin akuntansi dengan SQLite *in-memory*, dan skenario uji regresi. |
| [**`docs/BACKUP_AND_RECOVERY.md`**](./docs/BACKUP_AND_RECOVERY.md) | **Protokol Cadangan & Pemulihan**: Mekanisme SQLite Online Backup API aman, verifikasi integritas berkas, dan penanganan bencana mati listrik. |

---

## 📋 Rencana Kerja Bertahap (`docs/PLANS/`)

1. [**`docs/PLANS/P.1.md`**](./docs/PLANS/P.1.md) — Fondasi Proyek, Konfigurasi Electron IPC & Migrator SQLite.
2. [**`docs/PLANS/P.2.md`**](./docs/PLANS/P.2.md) — Inti Mesin Akuntansi (*Accounting Engine*, COA, Jurnal, Ledger, Reversal).
3. [**`docs/PLANS/P.3.md`**](./docs/PLANS/P.3.md) — Manajemen Kas, Rekening Bank, Saldo Awal & Transaksi Operasional.
4. [**`docs/PLANS/P.4.md`**](./docs/PLANS/P.4.md) — Piutang Usaha (*Invoices*) & Utang Usaha (*Bills*) beserta Pelunasan Bertahap.
5. [**`docs/PLANS/P.5.md`**](./docs/PLANS/P.5.md) — Manajemen Aset Tetap, Penyusutan Garis Lurus & Perencanaan Anggaran (*Budgeting*).
6. [**`docs/PLANS/P.6.md`**](./docs/PLANS/P.6.md) — Mesin Pelaporan Keuangan (Laba Rugi, Neraca, Arus Kas Direct) & Ekspor Excel/PDF.
7. [**`docs/PLANS/P.7.md`**](./docs/PLANS/P.7.md) — Integrasi Dashboard Utama & UI Shell Pengguna.
8. [**`docs/PLANS/P.8.md`**](./docs/PLANS/P.8.md) — Hardening Keamanan, Backup Terjadwal & Pengemasan Windows Installer (.exe).

---

## 🧠 Tooling & AI Assistance (Graphify + Superpowers)

Proyek ini dilengkapi dengan integrasi tool bantu pengembangan AI:

- **Graphify**: Terpasang di `.agents/` (`rules/graphify.md`, `skills/graphify/`, `workflows/graphify.md`) untuk pemetaan keterkaitan kode, skema SQL, dan dokumen berbasis AST (*Abstract Syntax Tree Knowledge Graph*).
- **Superpowers**: Terintegrasi aktif untuk memandu disiplin rekayasa perangkat lunak:
  - *Test-Driven Development (TDD)* sebelum implementasi logika akuntansi.
  - *Systematic Debugging* saat menemukan selisih debit/kredit.
  - *Verification Before Completion* sebelum mengklaim fitur selesai.

---

## 🛠️ Menjalankan Proyek (Mode Pengembangan)

```bash
# Instalasi dependensi
npm install

# Menjalankan aplikasi secara lokal (Full Offline)
npm run dev

# Membangun installer Windows offline (.exe)
npm run build:win
```

---

## ⚖️ Lisensi
Hak Cipta © 2026 UMKM Finance Desktop. Dilindungi Undang-Undang.
