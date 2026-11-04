# Product Requirements Document (PRD)
## Kerabat Jurnal

**Versi:** 1.0  
**Status:** Disetujui untuk Implementasi  
**Target Platform:** Windows 10 / 11 (64-bit Desktop)  
**Mata Uang:** Indonesian Rupiah (IDR)  
**Standar Akuntansi:** Double-Entry Bookkeeping (mengacu pada SAK EMKM)

---

## 1. Pendahuluan & Visi Produk

### 1.1 Visi Produk
Kerabat Jurnal adalah perangkat lunak akuntansi berbasis desktop yang dirancang untuk memberdayakan pemilik Usaha Mikro, Kecil, dan Menengah (UMKM) dalam mengelola, mencatat, mengontrol, dan menganalisis kesehatan keuangan bisnis mereka secara independen. 

Aplikasi ini menggabungkan kemudahan antarmuka transaksi modern dengan kepatuhan sistem pembukuan berpasangan (*double-entry bookkeeping*), sehingga memastikan setiap transaksi terverifikasi matematis, seimbang, dan bebas dari selisih saldo.

### 1.2 Tujuan Utama (Product Objectives)
1. **Mempermudah Pencatatan Harian:** Mengeliminasi kerumitan teknis debit/kredit pada transaksi kas/bank umum bagi pengguna non-akuntan.
2. **Pemisahan Entitas Keuangan:** Memisahkan keuangan pribadi pemilik dan entitas bisnis secara tegas melalui pencatatan setoran modal (*owner capital*) dan penarikan pribadi (*drawings/prive*).
3. **Visibilitas Likuiditas Real-Time:** Memberikan visibilitas langsung terhadap saldo kas tunai, rekening bank, serta dompet digital (*e-wallet*).
4. **Pengendalian Piutang & Utang:** Mengurangi risiko piutang macet dan memantau jatuh tempo kewajiban kepada pemasok secara sistematis.
5. **Otomatisasi Laporan Keuangan Standar:** Menghasilkan Laporan Laba Rugi, Neraca, dan Arus Kas secara otomatis dari buku besar jurnal.
6. **Privasi & Keandalan Offline-First:** Beroperasi 100% tanpa internet, menjamin kedaulatan data finansial pemilik usaha tetap berada di komputer lokal.
7. **Ketahanan Data:** Perlindungan terhadap kegagalan perangkat keras melalui pencadangan berkala (*backup*) dan pemulihan (*restore*) terverifikasi.

---

## 2. Pengguna Sasaran (Target Persona)

| Persona | Karakteristik & Kebutuhan Bisnis |
|---|---|
| **Pemilik Toko Retail / Kelontong** | Volume transaksi harian tinggi, perputaran kas cepat, mengelola utang ke distributor grosir. |
| **Pemilik Usaha Kuliner / Cafe** | Pembelian bahan baku rutin tunai/tempo, pemisahan uang modal dan uang operasional harian. |
| **Penyedia Jasa (Laundry, Bengkel, Servis)** | Pencatatan piutang pelanggan, pembayaran bertahap (*partial payment*), biaya listrik & utilitas. |
| **Freelancer / Konsultan Independen** | Faktur pembayaran jasa (*invoicing*), rekonsiliasi penerimaan bank, penarikan prive bulanan. |
| **Distributor Kecil / Perdagangan** | Memerlukan pencatatan jatuh tempo invoice pelanggan (*Aging Receivables*) dan pembayaran termin. |

---

## 3. Ruang Lingkup Produk (Scope)

### 3.1 Termasuk dalam Lingkup (In Scope)
- Buku Kas & Bank Terintegrasi (Kas Tunai, Rekening Giro/Tabungan, E-Wallet).
- Mesin Jurnal Pembukuan Berpasangan (*Double-entry Accounting Core*).
- Bagan Akun Standar (*Chart of Accounts*) yang dapat disesuaikan.
- Pencatatan Transaksi Operasional (Pemasukan, Pengeluaran, Transfer Antar Rekening).
- Faktur Penjualan & Piutang Usaha (*Accounts Receivable*) beserta pelunasan bertahap.
- Tagihan Pemasok & Utang Usaha (*Accounts Payable*) beserta pelunasan bertahap.
- Setoran Modal dan Penarikan Prive Pemilik.
- Manajemen Aset Tetap sederhana (Penyusutan Garis Lurus / *Straight-line*).
- Manajemen Anggaran Bulanan & Tahunan (*Budget vs Actual*).
- Jurnal Manual & Jurnal Pembalik (*Reversal Journal*).
- Laporan Keuangan: Laba Rugi, Neraca, Laporan Arus Kas (Metode Langsung), Neraca Saldo, Buku Besar.
- Ekspor Dokumen ke Microsoft Excel (.xlsx) dan Dokumen PDF (.pdf).
- Pencadangan (*Backup*) dan Pemulihan (*Restore*) Database SQLite aman.

### 3.2 Di Luar Lingkup MVP (Out of Scope)
- Integrasi API Online Banking / Auto-Scraping Mutasi Rekening.
- Sistem Point of Sale (POS) kasir dengan barcode scanner real-time.
- Manajemen inventaris stok berbasis FIFO/WAVG berkelanjutan (disediakan akun beban HPP / akun inventaris periodik).
- Penggajian kompleks (*Payroll*) dengan perhitungan PPh 21 / BPJS otomatis.
- E-Faktur dan pelaporan pajak terintegrasi ke DJP Online.
- Sinkronisasi Multi-cabang berbasis Cloud.
- Asisten Finansial AI / Rekomendasi LLM dinamis.

---

## 4. Modul Fungsional & Spesifikasi Fitur

### 4.1 Modul Dashboard Eksekutif
- **Kartu Ringkasan Likuiditas:** Saldo Total Kas, Saldo Total Bank, Total Piutang Belum Tertagih, Total Utang Belum Lunas.
- **Kartu Performa Finansial:** Total Pendapatan Periode, Total Beban Periode, Laba Bersih Periode.
- **Grafik Interaktif:**
  - Grafik Batang/Area: Tren Pendapatan vs Pengeluaran per bulan.
  - Grafik Garis: Tren Laba Bersih kumulatif.
- **Daftar Peringatan Operasional:**
  - Tagihan Mendekati Jatuh Tempo (≤ 7 hari).
  - Piutang Lewat Jatuh Tempo (*Overdue*).
  - 5 Transaksi Terakhir yang Diposting.
- **Filter Periode:** Hari Ini, Minggu Ini, Bulan Ini, Tahun Ini, Rentang Tanggal Khusus.
- **Aturan Integritas:** Seluruh angka di dasbor dihitung langsung dari jurnal berstatus `POSTED`.

### 4.2 Modul Transaksi Operasional
1. **Pemasukan (Income):**
   - Atribut: Tanggal, Kategori Pendapatan (terpetakan ke COA Revenue), Akun Kas/Bank Penerima, Nominal (IDR), Pelanggan (opsional), Catatan/Deskripsi, Lampiran Struk (opsional).
   - Efek Jurnal: Debit Kas/Bank, Kredit Akun Pendapatan terkait.
2. **Pengeluaran (Expense):**
   - Atribut: Tanggal, Kategori Beban (terpetakan ke COA Expense), Akun Kas/Bank Pengirim, Nominal (IDR), Vendor (opsional), Catatan, Lampiran.
   - Efek Jurnal: Debit Akun Beban terkait, Kredit Kas/Bank.
3. **Transfer Antar Rekening (Transfer):**
   - Atribut: Tanggal, Akun Kas/Bank Sumber, Akun Kas/Bank Tujuan, Nominal, Catatan.
   - Aturan Bisnis: Transfer **bukan** pendapatan dan **bukan** beban. Total aset tidak berubah.
   - Efek Jurnal: Debit Kas/Bank Tujuan, Kredit Kas/Bank Sumber.
4. **Status Transaksi & Kebijakan Edit:**
   - Status: `DRAFT`, `POSTED`, `REVERSED`.
   - **Kaidah Kekal:** Transaksi berstatus `POSTED` tidak dapat diedit atau dihapus secara destruktif. Perbaikan transaksi dilakukan via mekanisme *Reversal* (menghasilkan jurnal pembalik) dan pencatatan transaksi revisi baru.

### 4.3 Modul Mesin Akuntansi (Accounting Core)
1. **Bagan Akun (Chart of Accounts - COA):**
   - Klasifikasi Utama: Aset (1000), Liabilitas (2000), Ekuitas (3000), Pendapatan (4000), Beban Pokok Penjualan (5000), Beban Operasional (6000), Pendapatan Lain-lain (7000), Beban Lain-lain (8000).
   - Pengaturan: Penambahan akun baru, modifikasi nama akun, penonaktifan akun tanpa riwayat saldo.
   - Proteksi: Akun Sistem (`is_system = 1`) yang menjadi jangkar posting transaksi tidak boleh dihapus.
2. **Jurnal Umum (General Journal):**
   - Pencatatan jurnal manual untuk kebutuhan akuntansi penyesuaian/lanjutan.
   - Validasi Wajib: Setiap jurnal harus memiliki minimal 2 baris baris transaksi, serta $\sum\text{Debit} = \sum\text{Kredit}$.
   - Pengecekan Periode: Dilarang memposting ke periode buku yang telah berstatus `LOCKED`.
3. **Buku Besar (General Ledger):**
   - Rekam jejak kronologis setiap mutasi akun beserta saldo berjalan (*running balance*).
4. **Neraca Saldo (Trial Balance):**
   - Rekapitulasi posisi saldo debit dan kredit seluruh akun pada periode yang dipilih. Memverifikasi keseimbangan total saldo sistem.

### 4.4 Modul Kas, Bank & Rekonsiliasi
- Pembuatan akun finansial bertipe `CASH` (Kas Kecil, Kas Toko), `BANK` (BCA, Mandiri, BRI, dll), dan `EWALLET` (GoPay, OVO, ShopeePay).
- Setiap akun finansial terhubung 1-ke-1 dengan akun neraca COA bertipe `ASSET`.
- Fitur mutasi kas untuk melacak arus kas masuk dan keluar secara rinci.
- Rekonsiliasi manual: Menandai transaksi yang telah cocok dengan rekening koran fisik (*cleared status*).

### 4.5 Modul Piutang Usaha (Accounts Receivable)
- Master Data Pelanggan (*Customer*).
- Pembuatan Faktur Penjualan (*Invoice*):
  - Atribut: Nomor Faktur, Tanggal, Tanggal Jatuh Tempo, Rincian Baris Barang/Jasa (*invoice_lines*), Total Nilai.
  - Efek Jurnal saat Posting: Debit Piutang Usaha (1300), Kredit Pendapatan (4100/4200).
- Pencatatan Pelunasan Piutang (*Settlement*):
  - Mendukung pelunasan bertahap (*partial payment*) maupun pelunasan penuh.
  - Efek Jurnal: Debit Kas/Bank Terpilih, Kredit Piutang Usaha.
- Status Faktur: `UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`.

### 4.6 Modul Utang Usaha (Accounts Payable)
- Master Data Pemasok (*Vendor*).
- Pembuatan Tagihan Pembelian (*Bill*):
  - Atribut: Nomor Tagihan, Tanggal, Tanggal Jatuh Tempo, Rincian Baris Beban/Barang (*bill_lines*), Total Nilai.
  - Efek Jurnal saat Posting: Debit Beban/Aset terkait, Kredit Utang Usaha (2100).
- Pencatatan Pembayaran Tagihan (*Settlement*):
  - Mendukung pembayaran bertahap maupun pelunasan lunas.
  - Efek Jurnal: Debit Utang Usaha, Kredit Kas/Bank Terpilih.
- Status Tagihan: `UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`.

### 4.7 Modul Modal & Prive (Equity Management)
- **Setoran Modal (Capital Injection):**
  - Efek Jurnal: Debit Kas/Bank, Kredit Modal Pemilik (3100).
- **Penarikan Pribadi (Owner Drawings / Prive):**
  - Efek Jurnal: Debit Penarikan Pemilik (3200), Kredit Kas/Bank.
  - **Aturan Kritis:** Penarikan prive tidak boleh dimasukkan ke dalam kelompok beban operasional (tidak mengurangi Laba Bersih usaha).

### 4.8 Modul Aset Tetap & Penyusutan
- Pendaftaran aset: Nama Aset, Tanggal Perolehan, Harga Perolehan, Nilai Residu, Umur Ekonomis (Bulan).
- Metode Penyusutan: Garis Lurus (*Straight-Line Method*).
  $$\text{Penyusutan Bulanan} = \frac{\text{Harga Perolehan} - \text{Nilai Residu}}{\text{Umur Ekonomis (Bulan)}}$$
- Eksekusi penyusutan bulanan otomatis menghasilkan jurnal:
  - Debit: Beban Penyusutan Aset Tetap.
  - Kredit: Akumulasi Penyusutan Aset Tetap.
- Pencatatan pelepasan aset (*Asset Disposal*).

### 4.9 Modul Anggaran (Budgeting)
- Penetapan plafon anggaran per kategori beban untuk periode bulanan atau tahunan.
- Monitoring realisasi pengeluaran terhadap anggaran (*Budget vs Actual*).
- Indikator peringatan dini ketika penyerapan anggaran melebihi 80% dan 100%.

### 4.10 Modul Laporan Keuangan Standar
1. **Laporan Laba Rugi (Profit & Loss):**
   - Pendapatan Usaha - Beban Pokok Penjualan = Laba Kotor.
   - Laba Kotor - Total Beban Operasional = Laba Operasional.
   - Laba Operasional + Pendapatan Lain-lain - Beban Lain-lain = Laba Bersih.
2. **Neraca (Balance Sheet):**
   - Menyajikan posisi Aset Lancar, Aset Tetap, Liabilitas Lancar, Liabilitas Jangka Panjang, Modal Pemilik, dan Laba Ditahan.
   - Persamaan Fundamental: $\text{Aset} = \text{Liabilitas} + \text{Ekuitas}$.
3. **Laporan Arus Kas (Cash Flow Statement - Direct Method):**
   - Mengelompokkan mutasi kas/bank ke dalam 3 aktivitas: Operasi, Investasi, dan Pendanaan.
   - Rekonsiliasi: Saldo Kas Awal + Arus Kas Bersih = Saldo Kas Akhir.
4. **Laporan Pendukung:**
   - Laporan Aging Piutang & Utang (0-30 hari, 31-60 hari, 61-90 hari, >90 hari).
   - Laporan Realisasi Anggaran.
   - Buku Jurnal Lengkap & Buku Besar per Akun.
- Fitur Ekspor: Setiap laporan dapat diekspor ke format Excel (.xlsx) dan PDF (.pdf).

### 4.11 Modul Backup, Restore & Pengaturan
- **Pencadangan SQLite Aman:** Menggunakan SQLite Online Backup API (`better-sqlite3` backup method) tanpa mengunci operasi baca pengguna.
- **Pencadangan Otomatis:** Opsi backup berkala saat aplikasi ditutup atau setiap pergantian hari kerja.
- **Pemulihan Database:** Validasi integritas berkas cadangan sebelum menimpa database aktif.
- **Pengaturan Profil Usaha:** Nama Usaha, Alamat, Nomor Kontak, Awal Tahun Buku, Logo Perusahaan.
- **Proteksi Akses:** Fitur PIN / Password aplikasi untuk menjaga kerahasiaan data finansial saat komputer ditinggalkan.

---

## 5. Alur Pengguna Utama (User Journey & Workflows)

### 5.1 Alur Setup Pertama Kali (Onboarding Flow)
```
Inisialisasi Aplikasi 
  └── Buat Profil Usaha & Pilih Periode Tahun Buku
        └── Buat Akun Kas & Rekening Bank (Finansial)
              └── Input Saldo Awal (Opening Balance)
                    └── Validasi Keseimbangan Saldo Awal:
                          ├─ Jika Total Aset = Total Liabilitas + Ekuitas ──> SIMPAN & SIAP DIGUNAKAN
                          └─ Jika Tidak Seimbang ──> Tampilkan Selisih & Tolak Posting Hingga Seimbang
```

### 5.2 Alur Siklus Transaksi ke Jurnal (Source of Truth Flow)
```
Input Transaksi oleh User (Form Sederhana)
  │
  ▼
Validasi Zod & Atomic SQLite Transaction
  │
  ▼
Accounting Engine Membuat Jurnal Seimbang
  │
  ├── 1. Simpan Transaksi Sumber (Dokumen Referensi: transactions / invoices)
  ├── 2. Simpan Header Jurnal (journal_entries - status POSTED)
  └── 3. Simpan Baris Jurnal (journal_lines - Debit & Kredit)
  │
  ▼
Commit Database
  │
  ▼
Hasil Terpantau Otomatis di Dashboard, Buku Besar & Seluruh Laporan
```

---

## 6. Persyaratan Non-Fungsional (NFR)

1. **Performa:**
   - Waktu respons render transaksi < 100 ms.
   - Kalkulasi Laporan Laba Rugi / Neraca untuk 10.000 jurnal < 500 ms.
   - Waktu peluncuran dingin aplikasi (*cold start*) < 2.5 detik pada Windows 10/11 standar.
2. **Ketersediaan & Keandalan:**
   - Dapat dioperasikan 100% tanpa jaringan internet (*Air-gapped / Offline*).
   - Mode SQLite Write-Ahead Logging (WAL) untuk menghindari *database locking*.
   - Tidak ada transaksi yang disimpan setengah jalan (*Zero partial commits*).
3. **Penyimpanan Angka Presisi:**
   - Seluruh nilai moneter Rupiah disimpan dalam bentuk bilangan bulat (`INTEGER`).
   - Tidak ada isu presisi desimal floating-point ($0.1 + 0.2 \neq 0.3$).
4. **Kompatibilitas:**
   - Windows 10 (x64) dan Windows 11 (x64).
   - Format file database portable SQLite 3.

---

## 7. Kriteria Penerimaan MVP (Acceptance Criteria)

Aplikasi dinyatakan lolos uji kelayakan produksi jika:
1. [x] Form onboarding berhasil memandu inisialisasi profil usaha dan COA standar Indonesia.
2. [x] Saldo awal wajib seimbang; aplikasi menolak melanjutkan jika aset awal tidak sama dengan liabilitas + ekuitas awal.
3. [x] Setiap transaksi Pemasukan, Pengeluaran, dan Transfer menghasilkan jurnal double-entry otomatis yang seimbang.
4. [x] Transaksi transfer antar rekening sama sekali tidak memengaruhi akun pendapatan maupun beban.
5. [x] Transaksi berstatus `POSTED` tidak dapat dihapus atau diubah langsung; hanya dapat dibatalkan melalui prosedur `REVERSAL`.
6. [x] Laporan Neraca selalu memenuhi persamaan $\text{Aset} = \text{Liabilitas} + \text{Ekuitas}$ pada setiap tanggal pelaporan.
7. [x] Laporan Arus Kas memisahkan transaksi operasi, investasi (pembelian aset tetap tunai), dan pendanaan (prive/modal) secara presisi.
8. [x] Fitur backup dan restore terbukti mampu memulihkan database tanpa kehilangan atau kerusakan data.
9. [x] Aplikasi dapat dimatikan mendadak saat transaksi berlangsung tanpa menyebabkan korupsi berkas database.

## 8. Paket dan Lisensi

Rancangan lengkap: [`docs/superpowers/specs/2026-11-04-license-plans-design.md`](./superpowers/specs/2026-11-04-license-plans-design.md).

| Paket | Isi |
|---|---|
| **Free 14 hari** | Semua fitur Advance. Setelah 14 hari, data hanya bisa dibaca sampai kunci diaktifkan. |
| **Basic** | Pembukuan harian, tagihan, laporan inti, ekspor, tutup buku, cadangan. 1 usaha. |
| **Advance** | Semua fitur Basic, banyak usaha, aset baru, anggaran, rekonsiliasi bank, Buku Besar, Neraca Saldo, jurnal manual, kelola akun, kunci periode. |
