# Rencana Implementasi: Fase 3 (PLANS/P.3.md)
## Manajemen Kas, Rekening Bank & Transaksi Operasional

**Milestone:** Milestone 2 (M2) — Lapisan Operasional Bisnis  
**Estimasi Kompleksitas:** Sedang  
**Prasyarat:** Fase 2 (`PLANS/P.2.md`) telah selesai dan Mesin Akuntansi siap menerima posting jurnal.

---

## 1. Tujuan Fase
Menghubungkan aktivitas transaksi bisnis sehari-hari pengguna (Pemasukan, Pengeluaran, Transfer, dan Saldo Awal) dengan antarmuka yang ramah pengguna, serta secara otomatis menghasilkan jurnal berpasangan di balik layar tanpa membebani pengguna dengan terminologi akuntansi teknis.

---

## 2. Daftar Tugas Spesifik (Action Items)

### 2.1 Modul Akun Finansial (Kas & Bank)
- [ ] Buat backend service `src/main/services/financial-account.service.ts`:
  - Mengelola akun kas tunai, rekening giro/tabungan bank, dan akun dompet digital.
  - Memastikan setiap akun finansial terpetakan ke akun COA bertipe `ASSET` (1100-1299).
- [ ] Buat antarmuka UI `src/renderer/src/pages/CashBankPage.tsx`:
  - Kartu daftar akun kas/bank beserta saldo real-time (dihitung dari baris jurnal).
  - Modal tambah akun bank/kas baru.

### 2.2 Modul Setup Saldo Awal (Opening Balance Setup)
- [ ] Buat service `src/main/services/opening-balance.service.ts`:
  - Menerima saldo awal untuk kas, bank, piutang lama, utang lama, dan modal pemilik.
  - Menghasilkan jurnal pembuka khusus bertipe `OPENING_BALANCE`.
  - **Validasi Kritis:** Memastikan $\sum \text{Aset Awal} = \sum \text{Liabilitas Awal} + \sum \text{Ekuitas Awal}$. Tolak proses setup jika terdapat selisih modal.
- [ ] Buat alur UI Onboarding Saldo Awal di `src/renderer/src/pages/onboarding/OpeningBalanceWizard.tsx`.

### 2.3 Layanan Transaksi Operasional (`TransactionService`)
- [ ] Buat `src/main/services/transaction.service.ts`:
  - **Pemasukan (Income):**
    - Simpan rekaman di tabel `transactions`.
    - Panggil `AccountingEngine` untuk posting jurnal:
      - Debit: Akun Kas/Bank Penerima.
      - Kredit: Akun Kategori Pendapatan (`REVENUE`).
  - **Pengeluaran (Expense):**
    - Simpan rekaman di tabel `transactions`.
    - Panggil `AccountingEngine` untuk posting jurnal:
      - Debit: Akun Kategori Beban (`EXPENSE`).
      - Kredit: Akun Kas/Bank Pengirim.
  - **Transfer Antar Rekening (Transfer):**
    - Simpan rekaman di tabel `transactions`.
    - Panggil `AccountingEngine` untuk posting jurnal:
      - Debit: Akun Kas/Bank Tujuan.
      - Kredit: Akun Kas/Bank Sumber.
    - *Aturan:* Verifikasi bahwa transfer tidak menyentuh akun pendapatan atau beban.
  - **Pembatalan Transaksi:**
    - Memanggil `ReversalService` untuk membalik jurnal terkait, dan mengubah status transaksi menjadi `REVERSED`.

### 2.4 Antarmuka Transaksi Operasional (UI)
- [ ] Buat antarmuka `src/renderer/src/pages/TransactionsPage.tsx`:
  - Tabel riwayat transaksi dengan filter (Jenis: Pemasukan / Pengeluaran / Transfer, Tanggal, Rekening, Status).
  - Modal cepat `TransactionDialog.tsx` dengan komponen `CurrencyInput`.
  - Tombol aksi Reversal dengan konfirmasi dialog pencegahan kesalahan.

---

## 3. Kriteria Verifikasi Selesai (Definition of Done)
1. Transaksi pemasukan dan pengeluaran berhasil disimpan dan otomatis memicu terbitnya jurnal di tabel `journal_entries` dan `journal_lines`.
2. Transaksi transfer antar rekening memutasi saldo akun sumber dan tujuan dengan benar tanpa memengaruhi laporan laba rugi.
3. Transaksi berstatus `POSTED` tidak dapat diedit langsung; tombol pembatalan berhasil memicu pembuatan jurnal pembalik dan status transaksi berubah menjadi `REVERSED`.
4. Saldo akun kas/bank pada halaman Cash & Bank selalu identik dengan saldo akun buku besarnya.
