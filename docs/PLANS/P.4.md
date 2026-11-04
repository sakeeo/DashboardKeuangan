# Rencana Implementasi: Fase 4 (PLANS/P.4.md)
## Manajemen Piutang Usaha & Utang Usaha (Invoicing & Settlement)

**Milestone:** Milestone 2 (M2) — Lapisan Operasional Bisnis  
**Estimasi Kompleksitas:** Sedang  
**Prasyarat:** Fase 2 & 3 telah selesai (Mesin Akuntansi dan Manajemen Kas/Bank telah aktif).

---

## 1. Tujuan Fase
Membangun modul pengelolaan piutang pelanggan (*Accounts Receivable*) dan utang pemasok (*Accounts Payable*), mendukung pencatatan faktur/tagihan berbasis termin (*invoices & bills*), rincian baris barang/jasa, pencatatan pelunasan bertahap (*settlements / partial payments*), serta pemantauan umur utang/piutang (*aging*).

---

## 2. Daftar Tugas Spesifik (Action Items)

### 2.1 Manajemen Kontak & Pihak Ketiga (Parties Service)
- [ ] Buat `src/main/services/party.service.ts`:
  - CRUD master data pelanggan (*CUSTOMER*) dan pemasok (*VENDOR*).
  - Validasi keaktifan data saat digunakan pada transaksi baru.

### 2.2 Modul Piutang Usaha (Accounts Receivable & Invoicing)
- [ ] Buat backend service `src/main/services/invoice.service.ts`:
  - Membuat faktur penjualan dengan rincian baris item (`invoice_lines`).
  - Posting faktur memicu jurnal otomatis via `AccountingEngine`:
    - Debit: Piutang Usaha (Akun COA 1301).
    - Kredit: Pendapatan Usaha (Akun COA 4101 / 4201).
  - Status faktur: `UNPAID`.
- [ ] Pencatatan Pembayaran Piutang (*Settlement*):
  - Menerima pelunasan sebagian (*partial payment*) atau pelunasan penuh.
  - Memperbarui `paid_amount` pada tabel `invoices`.
  - Mengubah status: `PARTIALLY_PAID` jika sisa tagihan > 0, atau `PAID` jika lunas.
  - Posting jurnal pelunasan otomatis:
    - Debit: Akun Kas/Bank Penerima.
    - Kredit: Piutang Usaha (Akun COA 1301).
- [ ] Buat antarmuka UI `src/renderer/src/pages/ReceivablesPage.tsx`:
  - Formulir faktur penjualan interaktif (tambah baris item dinamis).
  - Tabel faktur dengan indikator badge status (`UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`).
  - Tombol aksi "Terima Pembayaran" yang memunculkan dialog pelunasan.

### 2.3 Modul Utang Usaha (Accounts Payable & Billing)
- [ ] Buat backend service `src/main/services/bill.service.ts`:
  - Membuat tagihan pembelian dari vendor dengan rincian baris item (`bill_lines`).
  - Posting tagihan memicu jurnal otomatis:
    - Debit: Akun Beban / Persediaan / Aset terkait.
    - Kredit: Utang Usaha (Akun COA 2101).
  - Status tagihan: `UNPAID`.
- [ ] Pencatatan Pembayaran Utang (*Bill Settlement*):
  - Menerima pembayaran termin dari akun kas/bank terpilih.
  - Memperbarui `paid_amount` pada tabel `bills`.
  - Posting jurnal pembayaran otomatis:
    - Debit: Utang Usaha (Akun COA 2101).
    - Kredit: Akun Kas/Bank Pengirim.
- [ ] Buat antarmuka UI `src/renderer/src/pages/PayablesPage.tsx`:
  - Formulir tagihan pembelian vendor.
  - Tabel daftar tagihan dengan pemantauan tanggal jatuh tempo.
  - Tombol aksi "Bayar Tagihan" untuk pembayaran termin.

### 2.4 Kalkulasi Umur Utang & Piutang (Aging Logic)
- [ ] Buat kueri agregasi aging di `src/main/database/repositories/aging.repo.ts`:
  - Mengelompokkan tagihan belum lunas ke dalam ember waktu (*buckets*):
    - Lancar (Belum Jatuh Tempo)
    - Menunggak 1 - 30 Hari
    - Menunggak 31 - 60 Hari
    - Menunggak 61 - 90 Hari
    - Menunggak > 90 Hari
  - Menandai status `OVERDUE` secara otomatis pada faktur yang melewati `due_date`.

---

## 3. Kriteria Verifikasi Selesai (Definition of Done)
1. Pembuatan faktur penjualan berhasil menambah saldo Piutang Usaha dan Pendapatan di Neraca Saldo.
2. Pelunasan sebagian (misal: bayar Rp 2.000.000 dari total Rp 5.000.000) mengubah status faktur menjadi `PARTIALLY_PAID`, mengurangi saldo piutang sebesar Rp 2.000.000, dan menambah saldo kas/bank penerima sebesar Rp 2.000.000.
3. Pembayaran berlebih (*overpayment*) ditolak oleh sistem dengan notifikasi validasi.
4. Laporan umur piutang dan utang menampilkan klasifikasi hari tunggakan secara akurat.
