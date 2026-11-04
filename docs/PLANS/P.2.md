# Rencana Implementasi: Fase 2 (PLANS/P.2.md)
## Inti Mesin Akuntansi (Accounting Engine, Jurnal, Ledger & Reversal)

**Milestone:** Milestone 1 (M1) — Inti Kepatuhan Akuntansi  
**Estimasi Kompleksitas:** Tinggi  
**Prasyarat:** Fase 1 (`PLANS/P.1.md`) telah selesai dan seluruh tabel DDL telah termigrasi.

---

## 1. Tujuan Fase
Membangun *Accounting Engine* sebagai jantung aplikasi. Mesin ini bertugas memvalidasi bahwa setiap mutasi keuangan menghasilkan jurnal double-entry yang seimbang ($\sum\text{Debit} = \sum\text{Kredit}$), mengelola buku besar, menghasilkan neraca saldo, mengelola penguncian periode, dan mengeksekusi jurnal pembalik (*reversal*) tanpa mutasi destruktif.

---

## 2. Daftar Tugas Spesifik (Action Items)

### 2.1 Domain Service Mesin Akuntansi (`AccountingEngineService`)
- [ ] Buat file `src/main/services/accounting-engine.service.ts`:
  - Metode `validateJournalBalance(lines: JournalLineInput[]): boolean`.
  - Metode `postJournalEntry(entry: JournalEntryInput, lines: JournalLineInput[]): JournalEntry`.
  - Proteksi: Menolak posting jika total debit $\neq$ total kredit.
  - Proteksi: Menolak posting jika tanggal jurnal masuk ke dalam `accounting_periods` berstatus `LOCKED`.
  - Proteksi: Memastikan `db.transaction()` digunakan agar penulisan header dan baris bersifat atomik.

### 2.2 Manajemen Chart of Accounts (COA Service)
- [ ] Buat `src/main/services/account.service.ts`:
  - Mengambil daftar seluruh akun berhierarki (Parent - Child).
  - Menambah akun baru dengan validasi keunikan kode per bisnis.
  - Mengubah nama akun dan mengaktifkan/menonaktifkan akun non-sistem.
  - Proteksi: Akun sistem (`is_system = 1`) dilarang dihapus atau dinonaktifkan jika memiliki riwayat saldo.

### 2.3 Layanan Buku Besar & Neraca Saldo (Ledger & Trial Balance Service)
- [ ] Buat `src/main/services/ledger.service.ts`:
  - Menghitung mutasi kronologis dan *running balance* per akun untuk rentang tanggal tertentu.
  - Menghitung Neraca Saldo (*Trial Balance*) per tanggal yang ditentukan:
    - Akun tipe Aset & Beban: Normal Saldo = Debit.
    - Akun tipe Liabilitas, Ekuitas & Pendapatan: Normal Saldo = Kredit.
    - Verifikasi: Total Saldo Debit Neraca Saldo harus sama dengan Total Saldo Kredit.

### 2.4 Mesin Jurnal Pembalik (Reversal Engine)
- [ ] Buat `src/main/services/reversal.service.ts`:
  - Metode `reverseJournalEntry(originalJournalId: string, reason: string, userId: string)`:
    - Mengambil jurnal asli berstatus `POSTED`.
    - Membuat jurnal baru berstatus `REVERSED` dengan membalik baris (Debit asli menjadi Kredit, Kredit asli menjadi Debit).
    - Memperbarui status jurnal asli menjadi `REVERSED`.
    - Mencatat relasi kedua id jurnal ke tabel `journal_entry_reversals`.
    - Mencatat aksi pembalikan ke dalam `audit_logs`.

### 2.5 Unit Testing Mesin Akuntansi
- [ ] Buat pengujian komprehensif di `tests/accounting-engine.test.ts`:
  - Uji penerimaan jurnal seimbang.
  - Uji penolakan jurnal timpang.
  - Uji penolakan baris negatif.
  - Uji pembalikan jurnal dan verifikasi dampak saldo bersih menjadi nol.
  - Uji penolakan posting ke periode terkunci.

---

## 3. Kriteria Verifikasi Selesai (Definition of Done)
1. Seluruh pengujian unit di `tests/accounting-engine.test.ts` berjalan 100% hijau (*pass*).
2. Sistem menolak transaksi jurnal manual jika terdapat selisih $\ge$ Rp 1 antara total debit dan total kredit.
3. Jurnal berstatus `POSTED` tidak dapat diubah atau dihapus; proses koreksi menghasilkan jurnal pembalik berpasangan.
4. Neraca Saldo (*Trial Balance*) selalu menunjukkan selisih saldo nol.
