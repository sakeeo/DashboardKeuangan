# Checklist Rilis (RELEASE_CHECKLIST.md)
## UMKM Finance Desktop

Uji di bawah **tidak dapat diotomasi** dan harus dilakukan manusia di komputer Windows yang nyata sebelum installer dibagikan. Centang setiap butir dan tulis catatan bila ada temuan.

Syarat awal otomatis (sudah dijalankan di pengembangan): `npm run build:win` menghasilkan installer di `dist/`, dan `npx playwright test tests/e2e` hijau.

| ✓ | Uji | Cara | Hasil yang diharapkan | Catatan |
|---|---|---|---|---|
| ☐ | Pasang di Windows 10 bersih | Salin installer `.exe` ke Windows 10 x64 (mesin virtual boleh), jalankan | Pemasangan selesai, ikon di Desktop dan Start Menu | |
| ☐ | Pasang di Windows 11 bersih | Sama, di Windows 11 x64 | Sama seperti di atas | |
| ☐ | Jalan tanpa internet | Putuskan jaringan (mode pesawat), buka aplikasi, jalankan onboarding, catat transaksi, buat laporan | Semua fitur berjalan, tidak ada pesan galat jaringan, font tampil benar | |
| ☐ | Waktu mulai dingin | Tutup aplikasi, mulai stopwatch saat klik ikon, berhenti saat Beranda tampil (ulangi 3 kali) | Rata-rata < 2,5 detik | |
| ☐ | Lokasi data | Buka `%APPDATA%\UMKM Finance` | Ada `umkm_finance.db` dan folder `backups`; tidak ada data di folder instalasi | |
| ☐ | Tutup paksa saat menyimpan | Catat transaksi, segera matikan lewat Task Manager (End Task), buka lagi | Aplikasi terbuka normal; transaksi tersimpan utuh atau tidak ada sama sekali, tidak setengah-setengah; neraca tetap "Seimbang" | |
| ☐ | Cadangan dan pemulihan | Cadangkan sekarang, tambah satu transaksi, lalu Pulihkan dari cadangan tadi | Aplikasi memulai ulang; transaksi tambahan hilang; ada salinan pengaman di folder `backups` | |
| ☐ | Cadangan rusak ditolak | Pulihkan dari berkas teks apa pun yang diganti nama menjadi `.db` | Pesan "tidak valid atau rusak"; data tidak berubah | |
| ☐ | Kunci aplikasi | Pengaturan → aktifkan PIN, tutup, buka lagi; coba PIN salah 5 kali | Layar kunci muncul; PIN benar membuka; 5 salah menahan 30 detik | |
| ☐ | Ekspor laporan | Laporan → Simpan Excel dan Simpan PDF untuk Untung Rugi | Berkas terbuka di Excel dan pembaca PDF; angka sama dengan layar | |
| ☐ | Hapus pemasangan | Uninstall dari Settings Windows | Aplikasi hilang; folder `%APPDATA%\UMKM Finance` tetap ada | |
| ☐ | Pasang ulang | Pasang installer lagi | Data lama muncul kembali tanpa onboarding | |

**Tanda tangan penguji:** ____________________  **Tanggal:** ____________
