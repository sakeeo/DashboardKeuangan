# Multi Usaha/Brand: Rancangan

Tanggal: 2026-11-04. Status: disetujui, menunggu rencana implementasi.

## Tujuan

Satu pengguna bisa mengelola beberapa usaha (brand) dengan pembukuan terpisah penuh: rekening, kategori, pelanggan, laporan, kata sandi kunci, cadangan, dan logo tidak tercampur. Pengguna berpindah brand lewat pemilih di sidebar.

Di luar cakupan: laporan gabungan lintas brand, banyak pengguna login, tag brand di dalam satu pembukuan.

## Keputusan

Satu file SQLite per brand. Alasan: isolasi data pasti, skema dan service yang ada tidak berubah, cadangan/pemulihan/hapus berlaku per file. Pendekatan `brand_id` di semua tabel ditolak (migrasi besar, risiko data bocor). `ATTACH` banyak DB ditolak (rumit, tidak diminta).

Ganti brand dilakukan dengan `app.relaunch()`, pola yang sama dengan pemulihan cadangan. Alasan: `db` dibuat sekali di `src/main/index.ts` dan dipegang sekitar 30 service dan IPC. Ganti-langsung butuh perombakan besar dan berisiko status basi.

## Arsitektur

- Registri: `userData/brands.json` berisi `{ activeId, brands: [{ id, name, dir }] }`.
- Bootstrap: bila `brands.json` belum ada, `kerabat_finance.db` yang sekarang didaftarkan sebagai brand pertama dengan `dir` = `userData`. Tidak ada berkas yang dipindah dan tidak ada migrasi data. Nama diambil dari tabel `businesses`.
- Brand baru: `userData/brands/<id>/kerabat_finance.db` dengan folder `backups` sendiri. DB dibuat lewat `runMigrations` plus seed bawaan (akun dan kategori), tanpa data contoh.
- `index.ts` membaca registri untuk menentukan berkas DB dan `backupDir` brand aktif sebelum membuat `DbHolder`.
- Modul baru `BrandRegistry` di main: murni, dengan `fs` yang disuntik agar mudah diuji. Operasi: bootstrap, list, create, rename, switch, delete.
- IPC (`brands:*`):
  - `brands:list` dan `brands:switch` masuk `openPrefixes`, sehingga bisa dipakai saat terkunci.
  - `brands:create`, `brands:rename`, `brands:delete` hanya saat terbuka.
- Rename mengubah `name` di registri dan `businesses.name` di DB brand terkait.
- Delete: hanya brand non-aktif, pengguna harus mengetik nama brand, folder dihapus permanen.

## UI

- Pemilih brand di kepala `SidebarNavigation.tsx`: avatar huruf awal dan nama brand aktif. Daftar brand, "Tambah usaha", "Kelola usaha". Memilih brand lain menampilkan konfirmasi "Pindah ke X? Aplikasi dimuat ulang", lalu `brands:switch`.
- Modal "Tambah usaha": satu kolom nama. Setelah Simpan, brand dibuat lalu aplikasi pindah ke brand itu.
- Pengaturan > Kelola usaha: tabel brand dengan aksi Ganti nama dan Hapus. Brand aktif ditandai dan Hapus-nya nonaktif.
- Layar kunci: menampilkan nama brand aktif dan tautan "Ganti usaha" (`brands:switch`).

## Kasus tepi

- Nama brand kembar ditolak (tanpa membedakan huruf besar/kecil).
- Folder brand hilang: ditandai "Berkas tidak ditemukan", tidak bisa dipilih.
- `brands.json` rusak: dibangun ulang dengan brand pertama sebagai satu-satunya brand.
- Hanya satu brand: pemilih tetap tampil, tanpa tombol hapus.

## Pengujian

- Vitest `BrandRegistry`: bootstrap, buat, ganti nama, hapus, `brands.json` rusak, nama kembar, folder hilang.
- Vitest renderer: pemilih brand dan modal tambah.
- E2E: buat brand lalu pindah, pastikan saldo brand lama tidak ikut terbawa.

## Perubahan saat implementasi

- `BrandRegistry` memakai `node:fs` asli (diuji dengan folder sementara), bukan `fs` yang disuntik.
- Pemilih brand berupa modal (bukan dropdown) karena sidebar dan tabel memotong elemen yang meluber.
- Nama brand aktif diselaraskan dari `businesses.name` saat `brands:list`; rename brand aktif memperbarui profil usaha lewat `BusinessService`, rename brand tidak aktif lewat `setBusinessNameInFile`.
- Nama dari modal "Tambah usaha" mengisi awal kolom nama onboarding; DB brand baru dibuat saat pertama dibuka dan disiapkan oleh onboarding yang sudah ada.
- E2E dibatalkan: `app.relaunch()` menutup aplikasi sehingga Playwright tidak bisa mengikutinya; diganti baris "Banyak usaha" di `docs/RELEASE_CHECKLIST.md`.
