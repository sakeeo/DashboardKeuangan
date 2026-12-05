<div align="center">

<img src="./docs/screenshots/banner.png" alt="Kerabat Kas — Kendalikan arus keuangan usaha" width="100%" />

# Kerabat Kas

**Aplikasi desktop akuntansi double-entry untuk UMKM Indonesia — 100% offline.**

<sub>An offline-first, double-entry accounting desktop app for Indonesian MSMEs.</sub>

[![Platform](https://img.shields.io/badge/platform-Windows%20x64-0F4A5A?style=flat-square&logo=windows&logoColor=white)](#)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white)](#)
[![React](https://img.shields.io/badge/React-19-2BB8E8?style=flat-square&logo=react&logoColor=white)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)](#)
[![SQLite](https://img.shields.io/badge/SQLite-WAL-003B57?style=flat-square&logo=sqlite&logoColor=white)](#)
[![Tests](https://img.shields.io/badge/tests-111%20files-3DB591?style=flat-square&logo=vitest&logoColor=white)](#-pengujian--kualitas)
[![Offline](https://img.shields.io/badge/telemetry-zero-3DB591?style=flat-square&logo=shield&logoColor=white)](#-privasi--kedaulatan-data)
[![License](https://img.shields.io/badge/license-Apache--2.0-D22128?style=flat-square&logo=apache&logoColor=white)](./LICENSE)

</div>

---

Kerabat Kas membantu pemilik usaha mikro, kecil, dan menengah mencatat transaksi harian seperti biasa — lalu **mesin akuntansi menerjemahkannya menjadi jurnal double-entry yang seimbang secara otomatis**. Semua data tersimpan di perangkat pengguna, tanpa akun cloud, tanpa server, dan tanpa telemetri.

Dibangun sebagai **modular monolith Electron** dengan isolasi proses yang ketat, validasi IPC berlapis, dan SQLite dalam mode WAL. Ringkasan dasbor, laba rugi, neraca, dan arus kas dihitung dari satu sumber kebenaran: jurnal yang sudah `POSTED`.

<table>
<tr>
<td width="50%">

**Untuk pengguna**
- Pembukuan rapi tanpa paham istilah debit/kredit
- Laporan siap cetak & ekspor Excel/PDF
- Data tetap bisa dibuka tanpa internet

</td>
<td width="50%">

**Untuk engineering**
- Invarian akuntansi diuji otomatis (debit = kredit)
- Kontrak IPC bertipe + validasi Zod
- 111 berkas uji, termasuk uji tema dan E2E Electron

</td>
</tr>
</table>

---

## 📸 Pratinjau Antarmuka

<div align="center">

| Tema Terang | Tema Gelap |
|:---:|:---:|
| <img src="./docs/screenshots/dashboard-light.png" alt="Dasbor Kerabat Kas tema terang" width="100%" /> | <img src="./docs/screenshots/dashboard-dark.png" alt="Dasbor Kerabat Kas tema gelap" width="100%" /> |

<sub>Pratinjau desain dari mockup resmi di <a href="./docs/mockups/dashboard6-glass.html"><code>docs/mockups/</code></a>, mengikuti Design System v2 “Glass Teal”.</sub>

</div>

---

## ✨ Fitur

| Modul | Kemampuan |
|---|---|
| **Dasbor** | Saldo kas & bank, laba bersih, arus kas, piutang/utang jatuh tempo, grafik pemasukan vs pengeluaran, catatan terakhir, dan panel “Perlu Diurus”. |
| **Kas & Transaksi** | Uang masuk/keluar dengan pintasan `F2`/`F3`, multi rekening (kas, bank, e-wallet), kategori, pencarian, pengurutan, pembatalan transaksi, serta rekonsiliasi bank. |
| **Piutang & Utang** | Invoice dan tagihan vendor, pembayaran sebagian, laporan aging, cetak dokumen, dan penanda lunas. |
| **Aset & Anggaran** | Register aset dengan penyusutan garis lurus, pelepasan aset, serta anggaran per akun dan periode. |
| **Akuntansi Inti** | Chart of Accounts SAK EMKM, jurnal otomatis, jurnal manual, Buku Besar, Neraca Saldo, koreksi/reversal, dan tutup buku per periode. |
| **Laporan** | Laba rugi, neraca, arus kas, aging, anggaran, Buku Besar, dan Neraca Saldo — lengkap dengan kop laporan dari profil usaha. |
| **Ekspor & Cetak** | Ekspor laporan ke **Excel (.xlsx)** dan **PDF**, cetak invoice/tagihan, logo usaha dikecilkan otomatis. |
| **Data & Cadangan** | SQLite lokal, cadangan otomatis, backup/restore dengan verifikasi integritas, dan proteksi kata sandi. |
| **Pengalaman Pengguna** | Tema terang/gelap/ikuti perangkat tanpa kedipan, sidebar yang bisa diciutkan, tabel pintar, dialog ramah keyboard, dan layout satu layar pada 1280×720 ke atas. |
| **Multi-usaha** | Kelola beberapa usaha dalam satu aplikasi (paket Advance), masing-masing dengan pembukuan terpisah. |

---

## 🔒 Privasi & Kedaulatan Data

- **Zero cloud, zero telemetry.** Tidak ada login akun, tidak ada sinkronisasi, tidak ada pengiriman analitik.
- Database dan lampiran berada di `%AppData%` milik pengguna.
- Model lisensi aplikasi dapat diaktifkan **tanpa internet**.
- Cadangan otomatis + pemulihan aman untuk skenario mati listrik atau berkas rusak.

---

## 🏗️ Arsitektur

```mermaid
flowchart TB
  subgraph Renderer["Renderer — React 19 + TypeScript"]
    UI["Halaman & Komponen UI"] --> State["Zustand + TanStack Query"]
  end

  State -->|"window.api.invoke"| Preload["Preload — contextBridge<br/>API bertipe"]
  Preload --> Main["Main Process — IPC Router"]

  Main -->|"Validasi Zod"| Services["Application Services"]

  Services --> Engine["Accounting Engine<br/>jurnal atomik · debit = kredit"]
  Services --> Reporting["Reporting<br/>laba rugi · neraca · arus kas"]
  Services --> Billing["Billing<br/>invoice · bill · settlement · aging"]
  Services --> Backup["Backup / Restore<br/>SQLite Online Backup API"]

  Engine --> DB[("SQLite — WAL<br/>26 tabel · migrasi bertahap")]
  Reporting --> DB
  Billing --> DB
  Backup --> DB
```

**Tiga prinsip yang dijaga:**

1. **Single Source of Truth** — dokumen transaksi hanyalah dokumen sumber; semua angka laporan berasal dari `journal_entries` dan `journal_lines` berstatus `POSTED`.
2. **Posting atomik** — setiap transaksi menulis jurnal yang seimbang dalam satu transaksi database; gagal di tengah berarti tidak ada yang tersimpan.
3. **Isolasi proses** — renderer tidak pernah menyentuh filesystem atau database; seluruh akses melewati IPC yang divalidasi.

Detail lengkap: [**`docs/ARCHITECTURE.md`**](./docs/ARCHITECTURE.md)

---

## 🧰 Tumpukan Teknologi

| Lapisan | Teknologi |
|---|---|
| Desktop | Electron 45 (context isolation, sandboxed renderer) |
| UI | React 19, TypeScript 7, Vite 8, Tailwind CSS 3.4 |
| State & Data | Zustand 5, TanStack Query 5, Recharts 3 |
| Database | SQLite via `better-sqlite3` 13 (WAL mode, migrasi bertahap) |
| Validasi | Zod 4 pada kontrak IPC |
| Dokumen | ExcelJS, PDFKit |
| Pengujian | Vitest 5, Testing Library, Playwright 1.64 (Electron E2E) |
| Build | electron-vite 6, electron-builder 26 |

---

## 🚀 Mulai Cepat

**Prasyarat:** Node.js 22+ dan npm. Untuk membangun installer: Windows 10/11 x64.

```bash
# 1. Instal dependensi
npm install

# 2. Jalankan aplikasi (mode pengembangan, full offline)
npm run dev

# 3. Jalankan seluruh uji unit & integrasi
npm test

# 4. Cek tipe
npm run typecheck

# 5. Bangun installer Windows offline (.exe)
npm run build:win
```

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan aplikasi Electron dengan hot reload |
| `npm test` | Vitest: unit, integrasi, invarian akuntansi |
| `npm run test:coverage` | Laporan cakupan uji |
| `npm run typecheck` | Pemeriksaan TypeScript tanpa emit |
| `npm run e2e` | Playwright: alur nyata di aplikasi Electron |
| `npm run pack` | Build + paket aplikasi + verifikasi hasil |
| `npm run build:win` | Installer Windows x64 |

> Aplikasi menyediakan **data contoh 6 bulan** untuk presentasi, sehingga dasbor langsung terisi saat pertama kali dijalankan.

---

## 🧪 Pengujian & Kualitas

- **111 berkas uji** dengan Vitest, termasuk pengujian mesin akuntansi memakai SQLite in-memory.
- **8 invarian matematika akuntansi** wajib lulus: keseimbangan debit/kredit, saldo normal akun, konsistensi neraca, dan lainnya.
- **Penjaga design system**: uji kontras warna, kesamaan token tema terang/gelap, dan larangan warna legacy.
- **E2E Electron** dengan Playwright: onboarding → catat transaksi → dasbor → cadangan → buka ulang, plus verifikasi 8 halaman pada 2 resolusi dan 2 tema.
- **Uji ketahanan**: backup/restore, pembatalan transaksi, periode terkunci, dan data contoh deterministik.

Strategi lengkap: [**`docs/TESTING.md`**](./docs/TESTING.md)

---

## 📁 Struktur Proyek

```text
src/
├─ main/            Proses utama Electron
│  ├─ database/     Migrasi, seed COA SAK EMKM, koneksi SQLite
│  ├─ services/     Accounting, billing, reporting, backup, license
│  ├─ ipc/          Router IPC + validasi Zod
│  └─ export/       Ekspor Excel & PDF
├─ preload/         contextBridge API bertipe
├─ renderer/        React: halaman, komponen, tema, store
└─ shared/          Tipe, skema Zod, kontrak IPC

docs/               PRD, arsitektur, skema DB, design system, testing
tests/              111 berkas uji Vitest + Playwright E2E
build/              Ikon aplikasi dan aset installer
```

---

## 📚 Dokumentasi

| Dokumen | Isi |
|---|---|
| [**PRD**](./docs/PRD.md) | Visi produk, persona, modul, NFR, alur pengguna, acceptance criteria |
| [**Arsitektur**](./docs/ARCHITECTURE.md) | Modular monolith, isolasi Electron, source of truth, alur jurnal |
| [**Basis Data**](./docs/DATABASES.md) | DDL 26 tabel, ERD Mermaid, indeks, seed COA SAK EMKM |
| [**Design System v2**](./docs/DESIGN_SYSTEM_V2.md) | Token “Glass Teal”, tipografi, radius, aturan komponen |
| [**Keamanan**](./docs/SECURITY.md) | Isolasi proses, validasi IPC, parameterised query, hashing |
| [**Pengujian**](./docs/TESTING.md) | Invarian akuntansi, strategi unit/integrasi/E2E |
| [**Cadangan & Pemulihan**](./docs/BACKUP_AND_RECOVERY.md) | SQLite Online Backup API, verifikasi integritas |
| [**Roadmap**](./docs/ROADMAP.md) | Tiga milestone: accounting engine → operasional → rilis |

---

## 💼 Model Paket Aplikasi

| Paket | Cakupan |
|---|---|
| **Free 14 hari** | Semua fitur Advance selama masa uji; setelahnya data hanya dapat dibaca sampai kunci diaktifkan. |
| **Basic** | Pembukuan harian, tagihan, laporan inti, ekspor, tutup buku, cadangan. Satu usaha. |
| **Advance** | Semua fitur Basic + multi-usaha, aset, anggaran, rekonsiliasi bank, jurnal manual, dan kunci periode. |

Aktivasi menggunakan kunci lisensi **tanpa internet**. Model paket ini adalah lisensi penggunaan produk jadi dan **terpisah** dari lisensi kode sumber.

---

## 📄 Lisensi

Kode sumber proyek ini dilisensikan di bawah **Apache License 2.0**.

Anda bebas menggunakan, memodifikasi, dan mendistribusikan kode — termasuk untuk keperluan komersial — dengan tetap mempertahankan atribusi, salinan lisensi, dan berkas [NOTICE](./NOTICE).

Lihat [**LICENSE**](./LICENSE) untuk teks lisensi lengkap.

---

<div align="center">

**Dibuat dengan teliti oleh [Kerabat Koding](https://github.com/sakeeo).**

<sub>Kerabat Kas · v1.0.0 · Windows x64 · 100% offline</sub>

</div>
