# Kerabat Jurnal

> **Kendalikan Arus Keuangan Usaha.** — by Kerabat Koding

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

## ✨ Fitur Tampilan & Laporan (V2)

- **Tema Terang / Gelap / Ikuti perangkat** di Pengaturan; pilihan tersimpan dan diterapkan sebelum tampilan pertama (tanpa kedipan).
- **Profil usaha**: nama, jenis usaha, alamat, telepon, email, dan logo (PNG/JPEG, dikecilkan otomatis). Tahun buku tampil hanya baca.
- **Tampilan satu layar**: halaman utama muat tanpa scroll halaman pada layar ≥ 1280×720; tabel menyesuaikan jumlah baris dengan tinggi layar dan dipaginasi.
- **Tabel pintar**: urutkan dengan klik header dan cari pada Uang Masuk & Keluar, Tagihan, Kas, Aset, Anggaran, laporan datar, dan Akuntansi Lanjutan.
- **Kop laporan** dari profil usaha (logo, nama, alamat, kontak) pada tampilan layar, Excel, dan PDF.
- Sidebar dapat diciutkan menjadi ikon; dialog memakai komponen `Modal` yang ramah keyboard.

## 🎟️ Paket

| Paket | Isi |
|---|---|
| **Free 14 hari** | Semua fitur Advance. Setelah 14 hari, data hanya bisa dibaca sampai kunci diaktifkan. |
| **Basic** | Pembukuan harian, tagihan, laporan inti, ekspor, tutup buku, cadangan. 1 usaha. |
| **Advance** | Semua fitur Basic, banyak usaha, aset baru, anggaran, rekonsiliasi bank, Buku Besar, Neraca Saldo, jurnal manual, kelola akun, kunci periode. |

Lisensi sekali bayar dan diaktifkan dengan kunci tanpa internet. Klaim tanpa login, tanpa cloud, dan tanpa telemetri tetap berlaku.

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
| [**`docs/DESIGN_SYSTEM_V2.md`**](./docs/DESIGN_SYSTEM_V2.md) | **Design System v2 "Glass Teal"**: satu-satunya aturan tampilan (token warna terang/gelap, tipografi, radius, shell, komponen, larangan). Rujukan visual: `docs/mockups/dashboard6-glass.html`. |
| [**`docs/ROADMAP.md`**](./docs/ROADMAP.md) | **Peta Jalan Pengembangan**: Rincian 3 Milestone (M1: Accounting Engine, M2: Business Operations, M3: Reporting & Release). |
| [**`docs/SECURITY.md`**](./docs/SECURITY.md) | **Keamanan & Privasi**: Proteksi isolasi Electron, validasi IPC dengan Zod, parameterised queries, hashing password, dan proteksi Full Offline. |
| [**`docs/TESTING.md`**](./docs/TESTING.md) | **Strategi Pengujian**: 8 Invarian matematika akuntansi wajib uji, pengujian unit mesin akuntansi dengan SQLite *in-memory*, dan skenario uji regresi. |
| [**`docs/BACKUP_AND_RECOVERY.md`**](./docs/BACKUP_AND_RECOVERY.md) | **Protokol Cadangan & Pemulihan**: Mekanisme SQLite Online Backup API aman, verifikasi integritas berkas, dan penanganan bencana mati listrik. |

---

## 📋 Rencana Kerja Bertahap (`docs/PLANS/`)

1. [**`docs/PLANS/INDEX.md`**](./docs/PLANS/INDEX.md) — Protokol eksekusi hemat token, keputusan desain, kontrak bersama, dan peta 8 fase (T1–T8).
2. [**`docs/PLANS/PROGRESS.md`**](./docs/PLANS/PROGRESS.md) — Daftar centang progres per task; dibaca di awal setiap sesi agar tidak mengulang pekerjaan.
3. **`docs/PLANS/tasks/`** — Rincian task kecil per fase: [T1 Fondasi](./docs/PLANS/tasks/T1-foundation.md) · [T2 Mesin Akuntansi](./docs/PLANS/tasks/T2-accounting-engine.md) · [T3 Kas & Transaksi](./docs/PLANS/tasks/T3-cash-transactions.md) · [T4 Piutang & Utang](./docs/PLANS/tasks/T4-receivables-payables.md) · [T5 Modal, Aset, Anggaran](./docs/PLANS/tasks/T5-equity-assets-budget.md) · [T6 Laporan](./docs/PLANS/tasks/T6-reports.md) · [T7 Dashboard](./docs/PLANS/tasks/T7-dashboard.md) · [T8 Keamanan & Rilis](./docs/PLANS/tasks/T8-hardening-release.md)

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
Hak Cipta © 2026 Kerabat Jurnal by Kerabat Koding. Dilindungi Undang-Undang.
