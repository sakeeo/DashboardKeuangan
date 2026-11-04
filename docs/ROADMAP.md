# Peta Jalan Pengembangan (ROADMAP.md)
## UMKM Finance Desktop

**Filosofi Pengembangan:** *Engine-First, UI-Second, Reliability-Always.*  
Pengembangan tidak dimulai dari antarmuka dasbor. Fokus pertama adalah membangun fondasi mesin akuntansi (*accounting engine*), validasi integritas debit-kredit, dan stabilitas basis data sebelum menghubungkan antarmuka visual transaksi dan pelaporan eksekutif.

---

## 🎯 Gambaran 3 Milestone Utama

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        MILESTONE 1 (M1)                                │
│                   CORE ACCOUNTING ENGINE & SCHEMA                      │
│  • Skema SQLite Lengkap & Migrasi                                      │
│  • Chart of Accounts (COA) Bawaan & Kustom                             │
│  • Service Validasi Jurnal Berpasangan (Debit = Kredit)                 │
│  • Buku Besar (Ledger) & Neraca Saldo (Trial Balance)                  │
│  • Manajemen Periode & Jurnal Pembalik (Reversal Engine)               │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        MILESTONE 2 (M2)                                │
│                      BUSINESS OPERATIONS LAYER                         │
│  • Akun Kas, Rekening Bank & E-Wallet                                  │
│  • Transaksi Pemasukan, Pengeluaran & Transfer Antar Rekening          │
│  • Manajemen Piutang Usaha (Invoicing & Pelunasan Cicilan)             │
│  • Manajemen Utang Usaha (Bill & Pembayaran Termin)                    │
│  • Setoran Modal & Penarikan Prive Pemilik                             │
│  • Manajemen Aset Tetap & Depresiasi Garis Lurus Otomatis              │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        MILESTONE 3 (M3)                                │
│                  REPORTING, SYSTEM & PRODUCTION RELEASE                │
│  • Dashboard Eksekutif & Visualisasi Grafik Tren Finansial             │
│  • Laporan Laba Rugi (P&L), Neraca (Balance Sheet), Arus Kas (Direct)  │
│  • Ekspor Terformat ke Excel (.xlsx) & PDF (.pdf)                      │
│  • Backup Aman (SQLite Backup API) & Verifikasi Pemulihan (Restore)   │
│  • Pengemasan Installer Windows (.exe / NSIS) via electron-builder     │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 📅 Rincian Rencana Kerja per Milestone

### Milestone 1: Accounting Engine & Database Foundation (M1)
**Fokus Utama:** Menjamin integritas perhitungan matematika pembukuan dan struktur data sebelum lapisan UI dibangun.

- [ ] **Pemberhentian 1.1: Setup Proyek & Konfigurasi Lingkungan**
  - Inisialisasi monorepo/struktur Electron + Vite + React + TypeScript.
  - Konfigurasi `electron-vite`, Tailwind CSS, dan komponen dasar.
  - Setup driver `better-sqlite3` dan isolasi context preload.
- [ ] **Pemberhentian 1.2: Skema Basis Data & Migrator**
  - Implementasi runner migrasi versi otomatis (`schema_migrations`).
  - Pembuatan seluruh DDL tabel utama, indeks, dan relasi foreign key.
  - Penanaman data awal (*seeding*) Bagan Akun Standar SAK EMKM Indonesia.
- [ ] **Pemberhentian 1.3: Mesin Jurnal & Validasi Keseimbangan**
  - Pembuatan service `AccountingEngine` untuk validasi $\sum\text{Debit} = \sum\text{Kredit}$.
  - Eksekusi posting jurnal atomik dengan transaksi SQLite (`BEGIN IMMEDIATE`).
  - Pengecekan status periode pembukuan (`OPEN` vs `LOCKED`).
- [ ] **Pemberhentian 1.4: Buku Besar, Neraca Saldo & Reversal**
  - Mesin kalkulasi saldo berjalan (*running balance*) Buku Besar.
  - Validasi Neraca Saldo (Trial Balance seimbang nol).
  - Mekanisme pembuatan jurnal pembalik (*reversal*) otomatis tanpa mutasi destruktif.
- **Kriteria Lolos M1:** Pengujian unit mesin akuntansi mencapai 100% lulus untuk skenario posting, penolakan jurnal timpang, dan pembalikan transaksi.

---

### Milestone 2: Operasional Bisnis & Transaksi Finansial (M2)
**Fokus Utama:** Antarmuka pencatatan harian yang mudah digunakan dan secara otomatis memicu pembuatan jurnal di M1.

- [ ] **Pemberhentian 2.1: Modul Kas, Rekening Bank & Saldo Awal**
  - UI manajemen akun finansial (Kas Tunai, Rekening Bank, Dompet Digital).
  - Formulir input Saldo Awal (*Opening Balance*) dengan validasi keseimbangan modal awal.
  - Rekonsiliasi manual mutasi rekening koran.
- [ ] **Pemberhentian 2.2: Transaksi Kas & Bank Harian**
  - Formulir Pemasukan (*Income*) terhubung ke kategori pendapatan.
  - Formulir Pengeluaran (*Expense*) terhubung ke kategori beban.
  - Formulir Transfer Antar Rekening (verifikasi: tidak memengaruhi Laba Rugi).
  - Riwayat transaksi dengan filter status, tanggal, dan pencarian instan.
- [ ] **Pemberhentian 2.3: Piutang Usaha & Penjualan Kredit**
  - Manajemen master data pelanggan (*Customer/Parties*).
  - Pembuatan faktur penjualan (*Invoice*) beserta rincian item.
  - Pencatatan pembayaran cicilan/pelunasan (*Settlement*) dan pembaruan sisa tagihan.
  - Laporan umur piutang (*Aging Receivables*).
- [ ] **Pemberhentian 2.4: Utang Usaha & Pembelian Kredit**
  - Manajemen master data pemasok (*Vendor/Parties*).
  - Pembuatan tagihan pembelian (*Bill*) beserta akun beban/aset.
  - Pencatatan pembayaran tagihan termin dan rekonsiliasi sisa utang.
  - Laporan umur utang (*Aging Payables*).
- [ ] **Pemberhentian 2.5: Modal, Prive & Depresiasi Aset**
  - Pencatatan setoran modal pemilik (*Capital Injection*) dan prive (*Drawings*).
  - Pendaftaran aset tetap dan jadwal otomatis penyusutan garis lurus bulanan.
- **Kriteria Lolos M2:** Seluruh alur transaksi operasional berhasil memicu jurnal berpasangan di M1 tanpa galat foreign key atau saldo gantung.

---

### Milestone 3: Pelaporan, Dashboard, Sistem & Rilis (M3)
**Fokus Utama:** Agregasi laporan eksekutif dari jurnal, pengalaman pengguna menyeluruh, keandalan backup, dan pengemasan installer.

- [ ] **Pemberhentian 3.1: Mesin Agregasi Laporan Keuangan**
  - Laporan Laba Rugi periodik (Pendapatan - HPP - Beban Operasional = Laba Bersih).
  - Laporan Neraca Keuangan ($\text{Aset} = \text{Liabilitas} + \text{Ekuitas}$).
  - Laporan Arus Kas Metode Langsung (Klasifikasi Operasi, Investasi, Pendanaan).
- [ ] **Pemberhentian 3.2: Dashboard Eksekutif & Visualisasi Data**
  - Kartu KPI saldo kas real-time, pendapatan, beban, dan margin laba.
  - Grafik tren pendapatan vs pengeluaran bulanan menggunakan Recharts.
  - Peringatan jatuh tempo utang dan piutang.
- [ ] **Pemberhentian 3.3: Ekspor Dokumen & Anggaran**
  - Ekspor seluruh laporan ke berkas Microsoft Excel (.xlsx) dengan formula rapi via ExcelJS.
  - Ekspor laporan berformat cetak resmi ke PDF via PDFKit.
  - Modul monitoring Anggaran vs Realisasi (*Budget vs Actual*).
- [ ] **Pemberhentian 3.4: Keamanan, Backup & Restore**
  - Layanan pencadangan database aman via SQLite Backup API.
  - Prosedur verifikasi integritas backup sebelum proses pemulihan (*restore*).
  - Penguncian aplikasi dengan PIN/Password dan hashing aman.
- [ ] **Pemberhentian 3.5: Pengemasan & Rilis Windows Installer**
  - Konfigurasi `electron-builder` untuk target Windows x64 (NSIS installer).
  - Pembuatan icon aplikasi (.ico) dan skrip build produksi.
  - Uji instalasi di lingkungan Windows 10 dan Windows 11 bersih.
- **Kriteria Lolos M3:** Aplikasi terinstal sempurna di Windows, seluruh laporan keuangan sinkron 100% dengan fisik uang kas, dan pengujian disaster recovery berhasil.
