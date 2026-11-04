# Rencana Implementasi: Fase 5 (PLANS/P.5.md)
## Manajemen Aset Tetap, Penyusutan & Perencanaan Anggaran

**Milestone:** Milestone 2 (M2) — Lapisan Operasional Bisnis  
**Estimasi Kompleksitas:** Sedang  
**Prasyarat:** Fase 2, 3, dan 4 telah selesai.

---

## 1. Tujuan Fase
Membangun modul pencatatan aset tetap usaha beserta penjadwalan penyusutan garis lurus (*straight-line depreciation*) otomatis yang menghasilkan jurnal akuntansi berkala, serta modul perencanaan anggaran pengeluaran (*budgeting*) untuk memantau efisiensi operasional.

---

## 2. Daftar Tugas Spesifik (Action Items)

### 2.1 Manajemen Aset Tetap (Fixed Assets Service)
- [ ] Buat `src/main/services/asset.service.ts`:
  - Pendaftaran aset baru: Nama Aset, Akun Aset (1501/1503), Akun Akumulasi Penyusutan (1502/1504), Akun Beban Penyusutan (6501), Tanggal Perolehan, Harga Perolehan, Nilai Residu, Umur Ekonomis (Bulan).
  - Metode Perhitungan Depresiasi Garis Lurus:
    $$\text{Penyusutan per Bulan} = \frac{\text{Harga Perolehan} - \text{Nilai Residu}}{\text{Umur Ekonomis (Bulan)}}$$
  - Eksekusi Depresiasi Bulanan (`runMonthlyDepreciation(periodKey)`):
    - Mencegah eksekusi ganda pada periode yang sama via tabel `depreciation_records`.
    - Menghasilkan jurnal penyusutan otomatis:
      - Debit: Beban Penyusutan Aset Tetap.
      - Kredit: Akumulasi Penyusutan Aset Tetap.
  - Pelepasan / Penjualan Aset (*Asset Disposal*):
    - Menghitung nilai buku (*Book Value* = Harga Perolehan - Total Akumulasi Penyusutan).
    - Mencatat laba/rugi pelepasan aset tetap ke jurnal.

### 2.2 Antarmuka Manajemen Aset (UI)
- [ ] Buat `src/renderer/src/pages/AssetsPage.tsx`:
  - Kartu daftar aset tetap aktif, nilai perolehan, akumulasi penyusutan, dan nilai buku saat ini.
  - Tombol aksi "Jalankan Penyusutan Bulan Ini".
  - Dialog detail jadwal amortisasi/depresiasi aset.

### 2.3 Modul Perencanaan Anggaran (Budget Service)
- [ ] Buat `src/main/services/budget.service.ts`:
  - Menetapkan plafon anggaran per akun beban (`EXPENSE`) untuk periode bulanan (`YYYY-MM`) atau tahunan (`YYYY`).
  - Menghitung realisasi pengeluaran aktual dari buku besar jurnal beban pada periode tersebut.
  - Menghitung persentase utilisasi anggaran:
    $$\text{Utilisasi (\%)} = \left(\frac{\text{Aktual Pengeluaran}}{\text{Plafon Anggaran}}\right) \times 100\%$$
- [ ] Buat antarmuka UI `src/renderer/src/pages/BudgetPage.tsx`:
  - Tabel perbandingan Anggaran vs Realisasi (*Budget vs Actual*).
  - Progress bar visual dengan indikator warna:
    - Hijau: Pengeluaran $\le 80\%$.
    - Kuning: Pengeluaran $81\% - 99\%$.
    - Merah: Pengeluaran $\ge 100\%$ (*Overbudget*).

---

## 3. Kriteria Verifikasi Selesai (Definition of Done)
1. Eksekusi penyusutan aset otomatis menghasilkan jurnal seimbang dan menurunkan nilai buku aset tanpa mengubah saldo kas/bank fisik.
2. Penyusutan tidak dapat dijalankan dua kali untuk periode bulan yang sama pada aset yang sama.
3. Halaman anggaran menampilkan angka realisasi aktual yang akurat sesuai dengan akumulasi jurnal beban yang telah diposting.
