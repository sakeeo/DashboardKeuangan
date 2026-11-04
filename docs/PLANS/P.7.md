# Rencana Implementasi: Fase 7 (PLANS/P.7.md)
## Integrasi Dashboard Utama & Antarmuka Pengguna

**Milestone:** Milestone 3 (M3) — Pelaporan Eksekutif, Sistem & Rilis  
**Estimasi Kompleksitas:** Sedang  
**Prasyarat:** Seluruh modul operasional dan mesin pelaporan di Fase 1 - 6 telah beroperasi.

---

## 1. Tujuan Fase
Menyatukan seluruh informasi finansial ke dalam satu antarmuka dasbor eksekutif yang responsif, menyajikan metrik kesehatan usaha secara langsung (*real-time*), menyajikan visualisasi grafik tren finansial interaktif, dan memberikan peringatan dini atas utang/piutang yang mendekati jatuh tempo.

---

## 2. Daftar Tugas Spesifik (Action Items)

### 2.1 Backend Aggregator Dasbor (`DashboardService`)
- [ ] Buat `src/main/services/dashboard.service.ts`:
  - Menghitung metrik ringkasan kartu dari baris jurnal berstatus `POSTED`:
    - Total Saldo Kas Fisik.
    - Total Saldo Rekening Bank & E-Wallet.
    - Total Pendapatan Periode Aktif.
    - Total Beban Periode Aktif.
    - Laba Bersih Periode Aktif.
  - Menghitung total piutang yang belum tertagih dari tabel `invoices`.
  - Menghitung total utang yang belum terbayar dari tabel `bills`.
  - Mengambil data tren bulanan pendapatan vs pengeluaran untuk 6 bulan terakhir.
  - Mengambil daftar transaksi terbaru (5 transaksi terakhir).
  - Mengambil daftar tagihan utang yang mendekati jatuh tempo ($\le 7$ hari).

### 2.2 Komponen Visualisasi Data & Kartu KPI
- [ ] Buat komponen kartu KPI di `src/renderer/src/components/dashboard/StatCard.tsx`:
  - Menampilkan angka nominal dengan font `font-mono tabular-nums`.
  - Indikator persentase kenaikan/penurunan dibanding periode sebelumnya.
- [ ] Buat grafik tren di `src/renderer/src/components/dashboard/RevenueExpenseChart.tsx`:
  - Menggunakan pustaka `recharts` (BarChart / AreaChart).
  - Warna bar hijau (`#059669`) untuk pendapatan, dan merah (`#E11D48`) untuk pengeluaran.
  - Tooltip kustom dengan format Rupiah `formatIDR()`.

### 2.3 Antarmuka Dasbor Utama (Dashboard Page)
- [ ] Buat halaman `src/renderer/src/pages/DashboardPage.tsx`:
  - Komponen pemilih rentang waktu di header (Hari Ini, Minggu Ini, Bulan Ini, Tahun Ini, Rentang Kustom).
  - Grid 4 kolom kartu metrik ringkasan.
  - Bagian tengah: Grafik pendapatan vs beban dan tren laba bersih.
  - Bagian bawah (2 kolom):
    - Kolom kiri: Tabel 5 transaksi terakhir yang diposting.
    - Kolom kanan: Daftar peringatan piutang menunggak & utang jatuh tempo.

### 2.4 Integrasi Navigasi Global & Shortcut Keyboard
- [ ] Hubungkan event listener keyboard global di `src/renderer/src/App.tsx`:
  - `Ctrl + N`: Membuka modal input cepat transaksi baru.
  - `Ctrl + J`: Membuka formulir jurnal manual.
  - `Ctrl + F`: Fokus ke bilah pencarian data.

---

## 3. Kriteria Verifikasi Selesai (Definition of Done)
1. Seluruh angka metrik di dasbor terbukti bersumber dari jurnal berstatus `POSTED` dan selalu sinkron dengan laporan keuangan resmi.
2. Grafik tren bulanan memperbarui visualisasi secara otomatis begitu transaksi baru disimpan.
3. Transaksi draft atau transaksi yang dibatalkan (*reversed*) tidak ikut terhitung dalam metrik pendapatan atau laba dasbor.
4. Pintasan keyboard global berfungsi lancar di seluruh halaman aplikasi.
