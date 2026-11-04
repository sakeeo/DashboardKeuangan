# Superpowers Engineering Rules & Standards

Proyek **UMKM Finance Desktop** menerapkan protokol rekayasa perangkat lunak ketat berbasis **Superpowers**:

---

## 1. Test-Driven Development (TDD) Wajib untuk Mesin Akuntansi
- Setiap fitur pada **Milestone 1 (Accounting Engine)**, kalkulasi debit-kredit, pembukuan jurnal berpasangan, buku besar, neraca saldo, dan pembalikan (*reversal*) **wajib diawali dengan penulisan unit test sebelum kode implementasi ditulis**.
- Tidak ada klaim bahwa fungsi akuntansi "berhasil" tanpa bukti eksekusi pengujian unit yang lulus 100%.

## 2. Single Source of Truth
- Sumber kebenaran satu-satunya untuk saldo kas, metrik dasbor, dan laporan keuangan adalah `journal_entries` dan `journal_lines` yang berstatus `POSTED`.
- Dilarang membuat agregasi laporan langsung dari tabel transaksi mentah.

## 3. Systematic Debugging
- Jika ditemukan selisih pada Neraca Saldo atau Laporan Keuangan ($\text{Aset} \neq \text{Liabilitas} + \text{Ekuitas}$), dilarang melakukan *patch* coba-coba (*trial and error*).
- Ikuti alur debugging sistematis:
  1. Identifikasi jurnal sumber penyebab selisih.
  2. Periksa baris debit dan kredit.
  3. Verifikasi penguncian periode.
  4. Perbaiki akar masalah pada logika posting mesin jurnal.

## 4. Verification Before Completion
- Sebelum mengonfirmasi bahwa tugas atau task rencana kerja (`docs/PLANS/tasks/*.md`) telah rampung, jalankan perintah verifikasi pengujian (`npm run test` / `PRAGMA integrity_check`) dan konfirmasi hasilnya.
