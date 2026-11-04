# Rencana Implementasi: Fase 1 (PLANS/P.1.md)
## Fondasi Proyek, Konfigurasi Electron IPC & Migrasi SQLite

**Milestone:** Persiapan M1 (Fondasi Infrastruktur)  
**Estimasi Kompleksitas:** Sedang  
**Prasyarat:** Node.js v20+ terpasang di sistem operasi.

---

## 1. Tujuan Fase
Membangun fondasi aplikasi desktop berbasis Electron, Vite, React, dan TypeScript dengan konfigurasi koneksi SQLite yang aman, mode WAL aktif, sistem migrasi otomatis, dan arsitektur IPC ber-tipe kuat (*type-safe*).

---

## 2. Daftar Tugas Spesifik (Action Items)

### 2.1 Inisialisasi Proyek & Konfigurasi Build
- [ ] Buat `package.json` dengan dependensi utama:
  - Runtime: `electron`, `better-sqlite3`, `zod`, `date-fns`, `lucide-react`, `clsx`, `tailwind-merge`.
  - Development: `typescript`, `vite`, `electron-vite`, `tailwindcss`, `postcss`, `autoprefixer`, `vitest`.
- [ ] Konfigurasikan `electron.vite.config.ts` untuk memisahkan kompilasi `main`, `preload`, dan `renderer`.
- [ ] Konfigurasikan `tsconfig.json` dan path alias (`@main/*`, `@preload/*`, `@renderer/*`).
- [ ] Konfigurasikan `tailwind.config.js` dengan token Verdana Health Design System (Navy `#0F172A`, Sage `#059669`, font Plus Jakarta Sans, DM Sans, Fira Code) sebagaimana dirinci di `docs/DESIGN_SYSTEM.md`.

### 2.2 Layer Koneksi Database SQLite & Migrator
- [ ] Buat modul koneksi singleton SQLite di `src/main/database/connection.ts`:
  - Path database dinamis ke `app.getPath('userData')/umkm_finance.db`.
  - Eksekusi otomatis PRAGMA (`foreign_keys = ON`, `journal_mode = WAL`, `synchronous = NORMAL`).
- [ ] Buat skrip migrator di `src/main/database/migrator.ts`:
  - Membuat tabel `schema_migrations` jika belum ada.
  - Membaca dan mengeksekusi berkas migrasi SQL secara berurutan sesuai nomor versi.
- [ ] Tulis berkas migrasi pertama `src/main/database/migrations/001_initial_schema.sql` (berdasarkan spesifikasi DDL di `DATABASES.md`).
- [ ] Tulis berkas migrasi kedua `src/main/database/migrations/002_seed_default_coa.sql` (menanam daftar akun standar SAK EMKM).

### 2.3 IPC Bridge & Isolasi Preload
- [ ] Definisikan kontrak antarmuka di `src/preload/api-contracts.ts`:
  - Skema respons `IpcResponse<T>` dan deklarasi kanal yang diizinkan.
- [ ] Implementasikan `src/preload/index.ts` menggunakan `contextBridge.exposeInMainWorld('api', { ... })`.
- [ ] Pasang error boundary dan handler dispatcher di Electron Main Process.

### 2.4 Antarmuka Pengguna Sederhana (App Shell)
- [ ] Inisialisasi React root di `src/renderer/src/main.tsx`.
- [ ] Pasang komponen layout dasar (Sidebar navigasi, Header, Kontainer halaman utama).
- [ ] Implementasikan komponen tes konektivitas database sederhana untuk memverifikasi bahwa IPC dan SQLite berhasil saling berbicara.

---

## 3. Kriteria Verifikasi Selesai (Definition of Done)
1. Perintah `npm run dev` berhasil memunculkan jendela aplikasi Electron tanpa galat pada konsol.
2. Berkas `umkm_finance.db` terbuat di folder data aplikasi pengguna dan seluruh 17 tabel inti berhasil dibuat.
3. Kueri `SELECT COUNT(*) FROM accounts` menghasilkan 28 baris akun bawaan SAK EMKM.
4. Renderer berhasil memanggil kueri versi migrasi melalui IPC dan menerima respons yang valid.
