# Strategi & Rencana Pengujian (TESTING.md)
## UMKM Finance Desktop

**Filosofi Pengujian:** *Math First, Interface Later.*  
Kebenaran matematis mesin akuntansi adalah prioritas tertinggi. Sebelum antarmuka visual diuji, mesin jurnal dan integritas buku besar harus terbukti 100% lolos uji regresi otomatis.

---

## 1. Piramida Pengujian (Testing Pyramid)

```text
               ▲
              / \
             /   \      E2E UI & Workflow Tests (Playwright / Spectron)
            /     \     [Uji Alur Pengguna: Buat Faktur -> Pelunasan]
           /───────\
          /         \   Integration Tests (SQLite In-Memory + IPC Handlers)
         /           \  [Uji Posting Transaksi -> Jurnal -> Ledger -> Laporan]
        /─────────────\
       /               \ Unit Tests (Accounting Engine Invariants & Math)
      /                 \[Debit = Kredit, Neraca Seimbang, Reversal Net Zero]
     /───────────────────\
```

---

## 2. Invarian Akuntansi Wajib Uji (Accounting Invariants)

Setiap pengujian mesin akuntansi harus memverifikasi kepatuhan terhadap 8 invarian matematika berikut:

| No | Invarian Akuntansi | Deskripsi & Verifikasi |
|---|---|---|
| **INV-1** | **Keseimbangan Jurnal Mutlak** | Untuk setiap `journal_entry`, $\sum \text{Debit} - \sum \text{Kredit} = 0$. Sistem harus melempar galat jika ada selisih sekecil 1 Rupiah pun. |
| **INV-2** | **Batas Baris Minimal** | Setiap jurnal yang diposting wajib memiliki minimal dua baris (`journal_lines.length >= 2`). |
| **INV-3** | **Non-Negatif Debit/Kredit** | Nilai nominal debit dan kredit tidak boleh bernilai negatif ($X \ge 0$). |
| **INV-4** | **Persamaan Fundamental Neraca** | Pada sembarang tanggal pelaporan $T$: $$\text{Total Aset}_T = \text{Total Liabilitas}_T + \text{Total Ekuitas}_T$$ |
| **INV-5** | **Net-Zero Reversal** | Penggabungan baris jurnal asli dengan jurnal pembalik (*reversal*) pada akun yang sama harus menghasilkan saldo mutasi bersih sama dengan nol ($0$). |
| **INV-6** | **Netralitas Transfer Kas** | Mutasi transfer antar rekening kas/bank tidak boleh menambah atau mengurangi akun bergolongan Pendapatan (4000-4999) maupun Beban (5000-8999). |
| **INV-7** | **Proteksi Periode Terkunci** | Sistem wajib menolak operasi posting jurnal apapun yang tanggalnya jatuh pada `accounting_periods` berstatus `LOCKED`. |
| **INV-8** | **Idempotensi Transaksi** | Pengiriman ulang (*retry*) transaksi dengan `idempotency_key` yang sama tidak boleh menduplikasi baris jurnal baru. |

---

## 3. Matriks Kasus Uji Unit (Unit Test Scenarios)

### 3.1 Kasus Uji Mesin Jurnal (`AccountingEngine.test.ts`)
1. **Test Case 1.1:** Posting transaksi pemasukan kas tunai Rp 1.000.000.  
   *Ekspektasi:* 1 Jurnal terbit. Debit: Kas Toko Rp 1.000.000, Kredit: Pendapatan Penjualan Rp 1.000.000. Jurnal status = `POSTED`.
2. **Test Case 1.2:** Upaya posting jurnal manual timpang (Debit: Rp 500.000, Kredit: Rp 400.000).  
   *Ekspektasi:* Transaksi dibatalkan (*Rollback*), galat `UNBALANCED_JOURNAL_ERROR` dilempar. Tidak ada baris yang tersimpan ke SQLite.
3. **Test Case 1.3:** Eksekusi Jurnal Pembalik (*Reversal*) untuk transaksi nomor `TRX-001`.  
   *Ekspektasi:* Jurnal baru terbit dengan status `REVERSED_ENTRY`, baris debit dan kredit tertukar sempurna, tabel `journal_entry_reversals` mencatat tautan kedua id jurnal.

### 3.2 Kasus Uji Buku Besar & Neraca Saldo (`LedgerService.test.ts`)
1. **Test Case 2.1:** Perhitungan saldo berjalan akun bertipe Debit-Normal (Aset/Beban).  
   *Formula Uji:* Saldo = Saldo Awal + Total Debit - Total Kredit.
2. **Test Case 2.2:** Perhitungan saldo berjalan akun bertipe Kredit-Normal (Liabilitas/Ekuitas/Pendapatan).  
   *Formula Uji:* Saldo = Saldo Awal + Total Kredit - Total Debit.
3. **Test Case 2.3:** Neraca Saldo (Trial Balance) kumulatif seluruh akun.  
   *Ekspektasi:* Kolom Total Debit sama persis dengan Kolom Total Kredit.

### 3.3 Kasus Uji Piutang & Utang (`SettlementService.test.ts`)
1. **Test Case 3.1:** Pembuatan Invoice Rp 5.000.000 -> Status `UNPAID`.
2. **Test Case 3.2:** Pembayaran termin 1 sebesar Rp 2.000.000 -> Status berubah menjadi `PARTIALLY_PAID`, sisa saldo menjadi Rp 3.000.000.
3. **Test Case 3.3:** Pembayaran termin 2 sebesar Rp 3.000.000 -> Status berubah menjadi `PAID`, sisa saldo menjadi Rp 0.
4. **Test Case 3.4:** Upaya pembayaran berlebih (overpayment) Rp 6.000.000 -> Ditolak dengan galat `OVERPAYMENT_NOT_ALLOWED`.

---

## 4. Eksekusi Pengujian dengan In-Memory SQLite

Untuk mencapai kecepatan pengujian tinggi tanpa overhead disk I/O, seluruh rangkaian unit test dijalankan menggunakan database SQLite dalam memori:

```typescript
// tests/setup.ts
import Database from 'better-sqlite3';
import { runMigrations } from '../src/main/database/migrator';

export function createTestDatabase() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  runMigrations(db);
  return db;
}
```

### Perintah Menjalankan Pengujian
```bash
# Menjalankan seluruh pengujian unit akuntansi
npm run test

# Menjalankan pengujian dengan mode pemantauan berkas (watch mode)
npm run test:watch

# Menjalankan laporan cakupan pengujian (test coverage)
npm run test:coverage
```
*Target Cakupan Kode Mesin Akuntansi:* Minimal 95% line coverage pada direktori `src/main/services/accounting/`.
