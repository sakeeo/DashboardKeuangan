# Rencana Implementasi: Fase 6 (PLANS/P.6.md)
## Mesin Pelaporan Keuangan & Ekspor Dokumen

**Milestone:** Milestone 3 (M3) — Pelaporan Eksekutif, Sistem & Rilis  
**Estimasi Kompleksitas:** Tinggi  
**Prasyarat:** Seluruh data jurnal di M1 dan transaksi operasional di M2 telah terintegrasi penuh.

---

## 1. Tujuan Fase
Membangun mesin pelaporan finansial standar akuntansi (Laba Rugi, Neraca Keuangan, dan Laporan Arus Kas Metode Langsung) yang dihitung secara eksklusif dari `journal_entries` dan `journal_lines` yang berstatus `POSTED`, serta menyediakan kapabilitas ekspor ke Microsoft Excel (.xlsx) dan PDF (.pdf).

---

## 2. Daftar Tugas Spesifik (Action Items)

### 2.1 Laporan Laba Rugi (Profit & Loss Engine)
- [ ] Buat `src/main/services/reports/profit-loss.service.ts`:
  - Mengambil total kredit - total debit untuk akun Pendapatan Usaha (4000-4999).
  - Mengambil total debit - total kredit untuk Beban Pokok Penjualan (5000-5999).
  - Hitung Laba Kotor: $\text{Gross Profit} = \text{Pendapatan Usaha} - \text{HPP}$.
  - Mengambil total beban operasional (6000-6999).
  - Hitung Laba Operasional: $\text{Operating Profit} = \text{Laba Kotor} - \text{Beban Operasional}$.
  - Tambahkan Pendapatan Lain-lain (7000-7999) dan kurangi Beban Lain-lain (8000-8999).
  - Hitung Laba Bersih: $\text{Net Profit} = \text{Laba Operasional} + \text{Pendapatan Lain} - \text{Beban Lain}$.

### 2.2 Laporan Neraca Keuangan (Balance Sheet Engine)
- [ ] Buat `src/main/services/reports/balance-sheet.service.ts`:
  - Aset Lancar (Kas, Bank, Piutang, Persediaan).
  - Aset Tetap (Peralatan, Kendaraan dikurangi Akumulasi Penyusutan).
  - Hitung Total Aset.
  - Liabilitas Lancar (Utang Usaha, Beban Akrual) + Liabilitas Jangka Panjang (Utang Bank).
  - Hitung Total Liabilitas.
  - Ekuitas: Modal Pemilik + Penarikan Prive (pengurang) + Laba Ditahan + **Laba Bersih Tahun Berjalan**.
  - Hitung Total Ekuitas.
  - **Verifikasi Kritis Neraca:** Memastikan $\text{Total Aset} = \text{Total Liabilitas} + \text{Total Ekuitas}$.

### 2.3 Laporan Arus Kas Metode Langsung (Cash Flow Engine)
- [ ] Buat `src/main/services/reports/cash-flow.service.ts`:
  - Menganalisis seluruh baris jurnal kas/bank (1100-1299).
  - Klasifikasi arus kas berdasarkan akun lawan (*offsetting account*):
    - **Aktivitas Operasi:** Penerimaan dari pelanggan, pembayaran ke pemasok, pembayaran beban operasional, penerimaan bunga.
    - **Aktivitas Investasi:** Pembelian peralatan/aset tetap secara tunai, penerimaan hasil penjualan aset tetap.
    - **Aktivitas Pendanaan:** Setoran modal kas oleh pemilik, penarikan prive tunai, pencairan pinjaman bank, pelunasan pokok utang bank.
  - Verifikasi Rekonsiliasi: Saldo Kas Awal + Arus Kas Bersih = Saldo Kas Akhir.

### 2.4 Modul Ekspor Excel & PDF
- [ ] Buat service ekspor Excel di `src/main/services/export/excel-export.service.ts`:
  - Menggunakan `exceljs` untuk menghasilkan berkas `.xlsx` dengan styling profesional, header bergaya, dan format angka mata uang IDR rapi.
- [ ] Buat service ekspor PDF di `src/main/services/export/pdf-export.service.ts`:
  - Menggunakan `pdfkit` untuk membuat dokumen laporan keuangan resmi siap cetak (A4 portrait).

### 2.5 Antarmuka Laporan Keuangan (UI)
- [ ] Buat `src/renderer/src/pages/ReportsPage.tsx`:
  - Tab navigasi: Laba Rugi, Neraca, Arus Kas, Neraca Saldo, Buku Besar.
  - Pemilih rentang tanggal (Bulan Ini, Kuartal Ini, Tahun Ini, Kustom).
  - Tombol aksi "Ekspor ke Excel" dan "Cetak / Ekspor PDF".
  - Tabel perbandingan komparatif (misal: bulan berjalan vs bulan lalu).

---

## 3. Kriteria Verifikasi Selesai (Definition of Done)
1. Laporan Neraca selalu seimbang ($\text{Total Aset} = \text{Total Liabilitas} + \text{Total Ekuitas}$) tanpa selisih Rp 1 pun pada setiap tanggal akhir periode.
2. Laba Bersih pada Laporan Laba Rugi terintegrasi sempurna dengan komponen ekuitas pada Laporan Neraca.
3. Laporan Arus Kas merekonsiliasi saldo awal dan saldo akhir kas fisik secara persis.
4. Berkas Excel dan PDF yang diekspor dapat dibuka di aplikasi Microsoft Excel dan PDF viewer tanpa galat format.
