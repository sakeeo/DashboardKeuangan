# Checklist Rilis (RELEASE_CHECKLIST.md)
## Kerabat Kas

Uji di bawah **tidak dapat diotomasi** dan harus dilakukan manusia di komputer Windows yang nyata sebelum installer dibagikan. Centang setiap butir dan tulis catatan bila ada temuan.

Syarat awal otomatis (sudah dijalankan di pengembangan): `npm run build:win` menghasilkan installer di `dist/`, dan `npx playwright test tests/e2e` hijau.

| ✓ | Uji | Cara | Hasil yang diharapkan | Catatan |
|---|---|---|---|---|
| ☐ | Pasang di Windows 10 bersih | Salin installer `.exe` ke Windows 10 x64 (mesin virtual boleh), jalankan | Pemasangan selesai, ikon di Desktop dan Start Menu | |
| ☐ | Pasang di Windows 11 bersih | Sama, di Windows 11 x64 | Sama seperti di atas | |
| ☐ | Jalan tanpa internet | Putuskan jaringan (mode pesawat), buka aplikasi, jalankan onboarding, catat transaksi, buat laporan | Semua fitur berjalan, tidak ada pesan galat jaringan, font tampil benar | |
| ☐ | Waktu mulai dingin | Tutup aplikasi, mulai stopwatch saat klik ikon, berhenti saat Beranda tampil (ulangi 3 kali) | Rata-rata < 2,5 detik | |
| ☐ | Lokasi data | Buka `%APPDATA%\Kerabat Finance` | Ada `kerabat_finance.db` dan folder `backups`; tidak ada data di folder instalasi | |
| ☐ | Tutup paksa saat menyimpan | Catat transaksi, segera matikan lewat Task Manager (End Task), buka lagi | Aplikasi terbuka normal; transaksi tersimpan utuh atau tidak ada sama sekali, tidak setengah-setengah; neraca tetap "Seimbang" | |
| ☐ | Cadangan dan pemulihan | Cadangkan sekarang, tambah satu transaksi, lalu Pulihkan dari cadangan tadi | Aplikasi memulai ulang; transaksi tambahan hilang; ada salinan pengaman di folder `backups` | |
| ☐ | Cadangan rusak ditolak | Pulihkan dari berkas teks apa pun yang diganti nama menjadi `.db` | Pesan "tidak valid atau rusak"; data tidak berubah | |
| ☐ | Kunci aplikasi | Pengaturan → aktifkan PIN, tutup, buka lagi; coba PIN salah 5 kali | Layar kunci muncul; PIN benar membuka; 5 salah menahan 30 detik | |
| ☐ | Banyak usaha | Sidebar → pilih usaha → Tambah usaha "Kopi Senja" → selesaikan onboarding, catat satu transaksi; pindah kembali ke usaha pertama; Pengaturan → Kelola usaha → ganti nama dan hapus "Kopi Senja" | Aplikasi memuat ulang tiap pindah; saldo dan transaksi tiap usaha terpisah; nama baru tampil di sidebar; hapus menolak nama yang salah dan menghapus semua data usaha itu; layar kunci menampilkan pilihan Ganti usaha bila PIN aktif | |
| ☐ | Ekspor laporan | Laporan → Simpan Excel dan Simpan PDF untuk Laba Rugi | Berkas terbuka di Excel dan pembaca PDF; angka sama dengan layar | |
| ☐ | PDF invoice | Tagihan → Tagihan ke pelanggan → PDF pada satu baris; ulangi di tab Tagihan dari pemasok | PDF terbuka dengan kop, item, total benar; batal di dialog simpan tidak menampilkan notifikasi | |
| ☐ | Hapus pemasangan | Uninstall dari Settings Windows | Aplikasi hilang; folder `%APPDATA%\Kerabat Finance` tetap ada | |
| ☐ | Pasang ulang | Pasang installer lagi | Data lama muncul kembali tanpa onboarding | |
| ☐ | Tema | Pengaturan → pilih Terang, Gelap, Ikuti perangkat; buka semua halaman di tiap tema | Teks dan tombol terbaca jelas di semua halaman; pilihan bertahan setelah aplikasi ditutup dan dibuka lagi | |
| ☐ | Profil dan kop laporan | Pengaturan → isi profil, unggah logo, Simpan; Laporan → Simpan PDF dan Simpan Excel | Kop memuat logo, nama usaha, alamat, dan kontak pada layar, PDF, dan Excel | |
| ☐ | Tanpa scroll di 1366×768 | Pada layar atau jendela 1366×768 buka Beranda, Uang Masuk & Keluar, Tagihan, Kas, Aset, Cadangan, Pengaturan | Tidak ada scrollbar halaman; tabel dipaginasi | |
| ☐ | Jendela kecil | Ubah ukuran jendela hingga 1280×720 | Tata letak tidak rusak; tidak ada teks terpotong yang menutupi tombol | |

**Tanda tangan penguji:** ____________________  **Tanggal:** ____________
