# Rencana Implementasi: Fase 8 (PLANS/P.8.md)
## Hardening Keamanan, Sistem Backup & Distribusi Windows

**Milestone:** Milestone 3 (M3) — Pelaporan Eksekutif, Sistem & Rilis  
**Estimasi Kompleksitas:** Sedang  
**Prasyarat:** Seluruh fitur aplikasi telah selesai diimplementasikan dan diuji.

---

## 1. Tujuan Fase
Menerapkan pengerasan keamanan aplikasi (*security hardening*), mengimplementasikan modul pencadangan dan pemulihan data SQLite yang tahan banting (*disaster recovery*), mengonfigurasi proteksi PIN aplikasi, serta mengemas aplikasi menjadi berkas installer resmi Windows (.exe / NSIS) yang siap didistribusikan ke pengguna UMKM.

---

## 2. Daftar Tugas Spesifik (Action Items)

### 2.1 Modul Pencadangan & Pemulihan (Backup & Restore Service)
- [ ] Implementasikan `src/main/services/backup.service.ts`:
  - Metode `createBackup(destinationPath?: string)`:
    - Melakukan `PRAGMA wal_checkpoint(TRUNCATE)`.
    - Menggunakan `db.backup()` untuk membuat salinan konsisten tanpa mengunci database.
    - Menghitung hash SHA-256 dan mencatat ke tabel `backup_history`.
  - Metode `restoreBackup(backupFilePath: string)`:
    - Melakukan uji integritas `PRAGMA integrity_check` pada berkas cadangan.
    - Menutup koneksi database aktif sementara.
    - Membuat salinan darurat (*failsafe backup*) sebelum penggantian berkas.
    - Mengganti berkas database aktif dan membuka kembali koneksi.
- [ ] Buat antarmuka UI `src/renderer/src/pages/SettingsBackupPage.tsx`:
  - Tombol "Buat Cadangan Sekarang" dengan dialog pemilihan folder penyimpanan.
  - Tabel riwayat pencadangan beserta status dan ukuran file.
  - Tombol "Pulihkan Database" dengan konfirmasi dialog peringatan ganda (*destructive action warning*).

### 2.2 Proteksi Akses & Keamanan Aplikasi
- [ ] Buat modul autentikasi lokal di `src/main/services/auth.service.ts`:
  - Opsi pengaturan PIN/Password aplikasi.
  - Hashing password menggunakan `bcrypt` / `argon2id`.
  - Layar kunci (*Lock Screen*) saat aplikasi pertama kali dibuka jika proteksi aktif.
- [ ] Validasi keamanan Electron:
  - Verifikasi bahwa `nodeIntegration: false`, `contextIsolation: true`, dan `sandbox: true` aktif pada jendela produksi.
  - Verifikasi bahwa seluruh panggilan IPC divalidasi oleh skema Zod.

### 2.3 Konfigurasi Pengemasan Windows Installer (`electron-builder`)
- [ ] Konfigurasikan target build pada `electron-builder.yml` atau `package.json`:
  - Target Platform: Windows 64-bit (`win`, target: `nsis`, arch: `x64`).
  - Konfigurasi NSIS: Izinkan pengguna memilih direktori instalasi, buat shortcut desktop, dan shortcut Start Menu.
  - Buat dan sematkan ikon resmi aplikasi: `resources/icon.ico`.
- [ ] Tambahkan skrip build produksi di `package.json`:
  ```json
  "scripts": {
    "build": "electron-vite build",
    "build:win": "electron-vite build && electron-builder --win --x64"
  }
  ```

### 2.4 Uji Coba Rilis Produksi (Production Smoke Test)
- [ ] Eksekusi `npm run build:win` dan verifikasi bahwa berkas installer `.exe` terbit tanpa galat.
- [ ] Uji instalasi berkas `.exe` pada mesin Windows bersih (tanpa Node.js terpasang).
- [ ] Lakukan verifikasi skenario:
  - Buka aplikasi -> Selesaikan setup onboarding -> Catat 10 transaksi -> Lakukan backup -> Hapus instalasi -> Pasang ulang -> Pulihkan backup -> Verifikasi seluruh data dan saldo kembali utuh 100%.

---

## 3. Kriteria Verifikasi Selesai (Definition of Done)
1. Berkas installer Windows (`UMKM-Finance-Setup-1.0.0.exe`) berhasil diproduksi dan terpasang dengan lancar.
2. Fitur backup dan restore terbukti mampu memulihkan database secara utuh setelah diuji dengan `PRAGMA integrity_check`.
3. Aplikasi berjalan mulus dalam kondisi komputer tanpa koneksi internet (*air-gapped*).
4. Tidak ada kebocoran modul Node.js di sisi antarmuka renderer (lolos audit keamanan Electron).
