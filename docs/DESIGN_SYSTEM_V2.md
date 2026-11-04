# Design System v2 — Kerabat Jurnal "Glass Teal"

**Ini satu-satunya aturan tampilan Kerabat Jurnal.** Dokumen lama (`DESIGN_SYSTEM.md`, Verdana Health) sudah tidak berlaku. Bila kode, mockup, dan dokumen ini berbeda, dokumen ini yang benar; ubah dokumen ini lebih dulu, baru kodenya.

Rujukan visual: [`docs/mockups/dashboard6-glass.html`](mockups/dashboard6-glass.html). Sumber token: `src/renderer/src/theme/tokens.css`. Pemetaan Tailwind: `tailwind.config.js`. Kelas bersama: `src/renderer/src/styles.css`.

---

## 1. Prinsip

1. **Tenang dan terang.** Panel kaca pucat di atas bingkai teal gelap. Angka jadi pusat perhatian, hiasan tidak boleh bersaing.
2. **Teal = struktur, hijau = laba, merah = rugi/terlambat, kuning = segera.** Warna status selalu disertai teks atau ikon, tidak pernah warna saja.
3. **Bulat dan lapang.** Sudut besar (12–28 px), jarak 8 px kelipatan, kartu putih bersih di atas kaca.
4. **Satu bahasa untuk semua halaman.** Halaman baru memakai komponen di bagian 7; jangan membuat gaya baru.
5. **Terbaca di dua tema.** Tema terang dan gelap memakai token yang sama; kontras teks ≥ 4,5:1.

---

## 2. Token warna

Dipakai lewat kelas semantik Tailwind (`bg-surface`, `text-fg`, ...), **bukan hex dan bukan nama warna**. Nilai berupa kanal RGB di `tokens.css`; modifier alpha (`bg-surface/50`) berfungsi. Pilihan tema (`Ikuti perangkat`, `Terang`, `Gelap`) disimpan di `localStorage` kunci `umkm.theme`.

| Token | Terang | Gelap | Pemakaian |
|---|---|---|---|
| `background` | 228 239 244 | 10 31 39 | Latar halaman (digradasi, lihat 2.1) |
| `surface` | 255 255 255 | 18 54 66 | Kartu, modal, input |
| `surface-2` | 242 247 249 | 14 44 55 | Blok dalam kartu, baris tabel selang |
| `line` / `divider` | 211 220 225 / 230 236 239 | 35 80 94 / 31 69 83 | Garis kartu / pemisah baris |
| `fg` | 36 52 59 | 234 244 246 | Teks utama |
| `fg-muted` | 92 109 117 | 165 189 197 | Teks sekunder |
| `fg-subtle` | 66 83 91 | 200 220 226 | Teks pendukung, menu tidak aktif |
| `primary` / `-hover` / `on-primary` | 15 74 90 / 10 60 74 / 255 255 255 | 43 184 232 / 78 200 240 / 6 36 46 | Tombol utama, segmen aktif |
| `accent` / `-hover` / `on-accent` / `accent-fg` | 43 184 232 / 30 160 210 / 6 36 46 / 23 98 127 | 43 184 232 / 78 200 240 / 6 36 46 / 169 227 247 | Fokus, sorotan biru langit, tautan |
| `hero` / `on-hero` | 205 238 250 / 36 52 59 | 21 78 99 / 234 244 246 | Sorotan lembut |
| `status-success` / `-fg` | 61 181 145 / 16 121 90 | 61 181 145 / 111 221 185 | Uang masuk, laba, lunas |
| `status-warning` / `-fg` | 247 200 115 / 138 90 7 | 247 200 115 / 247 200 115 | Segera jatuh tempo, hampir habis |
| `status-error` / `-fg` | 229 99 91 / 190 52 44 | 229 99 91 / 245 154 147 | Uang keluar, rugi, terlambat |
| `status-info` / `-fg` | 43 184 232 / 23 98 127 | 43 184 232 / 169 227 247 | Informasi netral |
| `scrim` | 4 20 26 | 0 0 0 | Latar belakang modal |

Token khusus shell (tidak untuk isi halaman):

| Token | Terang | Gelap | Pemakaian |
|---|---|---|---|
| `side` / `side-2` | 14 76 92 / 10 60 74 | 7 48 59 / 5 38 48 | Gradien sidebar |
| `side-tile` | 23 96 111 | 16 80 95 | Kotak ikon menu |
| `side-fg` / `side-on` | 213 232 236 / 255 255 255 | 188 214 220 / 255 255 255 | Teks menu / menu aktif |
| `ctl` / `ctl-fg` | 205 223 231 / 43 93 108 | 33 74 88 / 189 227 238 | Tombol bulat, segmen tidak aktif, tombol sekunder |
| `frame-a` / `frame-b` | 18 79 97 / 43 184 232 | 23 100 122 / 43 184 232 | Garis bingkai luar |
| `page-a` / `page-b` / `page-c` | 228 239 244 / 233 233 246 / 243 235 231 | 10 31 39 / 16 34 47 / 20 33 42 | Gradien latar |
| `glass-a` / `glass-b` / `glass-c` / `glass-line` | 247 249 248 / 222 236 245 / 229 230 246 / 255 255 255 | 15 44 54 / 13 48 62 / 24 40 66 / 80 140 160 | Panel kaca |
| `logo-*` | — | — | Warna logo, sama di kedua tema |

Aturan:
- Dilarang hex, `text-white`/`bg-white`, dan kelas warna bawaan Tailwind (`slate-*`, `emerald-*`, ...) di kode UI. Dijaga `tests/theme/no-legacy-colors.test.ts`.
- Setiap pasangan teks/latar harus ≥ 4,5:1 di kedua tema. Dijaga `tests/theme/contrast.test.ts`; bila gagal, ubah token, jangan turunkan ambang.
- Terang dan gelap wajib punya token yang persis sama (`tests/theme/tokens.test.ts`).
- Grafik memakai `rgb(var(--c-...))` agar ikut berganti tema.

### 2.1 Latar dan panel
- **Halaman:** `linear-gradient(120deg, page-a, page-b)` ditambah `radial-gradient` `page-c` di kiri bawah.
- **Bingkai luar** (`.app-frame`): jarak 14 px dari tepi jendela, radius 40 px, garis 3 px gradien `frame-a` → `frame-b`. Di bawah 1024 px bingkai dilepas (layar penuh).
- **Panel kaca** (`.glass-panel`): radius 28 px, gradien `glass-a → glass-b → glass-c`, blur 16 px, garis 1 px `glass-line` 75%, bayangan `-14px 0 34px` agar menimpa sidebar.

---

## 3. Tipografi

Font: **Plus Jakarta Sans** (judul), **DM Sans** (isi dan angka), **Fira Code** (hanya kode akun dan nomor dokumen). Semua angka rupiah memakai DM Sans `tabular-nums` tebal.

| Peran | Font | Ukuran / berat |
|---|---|---|
| Judul halaman (H1) | Plus Jakarta Sans | 26 px / 700, `leading-tight`, `tracking-tight` |
| Judul bagian (H2) | Plus Jakarta Sans | 18 px / 700 |
| Judul kartu (H3) | Plus Jakarta Sans | 15–16 px / 700 |
| Angka hero | Plus Jakarta Sans | 27 px / 700, `tabular-nums` |
| Angka kartu | DM Sans | 18–22 px / 700, `tabular-nums` |
| Isi | DM Sans | 14 px / 400 |
| Isi kecil, label | DM Sans | 12.5–13 px / 500 |
| Keterangan | DM Sans | 11.5–12 px |
| Label menu | DM Sans | 15 px / 500 (aktif 700) |
| Tombol aksi | DM Sans | 11.5 px / 700, huruf kapital, `tracking-[0.04em]` |

Rupiah diformat dengan `formatIDR` dari `@shared/money`. Jangan menulis format sendiri.

---

## 4. Spasi

Basis 8 px. Token Tailwind: `xs` 4, `sm` 8, `md` 16, `lg` 24, `xl` 32, `2xl` 48, `3xl` 64.

| Konteks | Nilai |
|---|---|
| Padding area isi panel | 24 px kiri-kanan, 4 px atas, 24 px bawah |
| Jarak antar bagian | 16 px (`gap-4`), judul bagian `mt-[18px] mb-2.5` |
| Padding kartu kecil | 12 px; kartu lebar (grafik, tabel) 16 px |
| Padding kartu hero | 12 px luar, 10×14 px blok dalam |
| Jarak antar menu sidebar | 10 px |

---

## 5. Radius dan bayangan

| Token | Nilai | Pemakaian |
|---|---|---|
| `rounded-sm` | 4 px | Batang grafik, penanda kecil |
| `rounded` | 8 px | Tag kecil |
| `rounded-md` | 12 px | **Kontrol**: tombol, input, segmen, baris daftar |
| `rounded-lg` | 16 px | Blok dalam kartu |
| `rounded-xl` | 18 px | **Kartu** |
| `rounded-2xl` | 22 px | **Kartu hero**, modal |
| `rounded-3xl` | 28 px | Panel kaca, sidebar |
| `rounded-full` | — | Tombol bulat, titik status, avatar |

Bayangan: `shadow-card` (kartu), `shadow-hero` (hero, `0 10px 30px`), `shadow-lg` (modal). Semua berwarna teal, tidak hitam pekat.

---

## 6. Tata letak shell

```
app-frame (bingkai gradien)
└─ lapisan dalam (padding 20 px)
   ├─ Sidebar (absolut, kiri, teal, ditimpa panel)
   └─ Panel kaca (margin-kiri 240 px terbuka / 64 px ikon saja)
      ├─ Topbar: logo · Kerabat Jurnal by Kerabat Koding · tagline · tema · pengguna
      └─ Area isi (bergulir bila panjang)
```

### 6.1 Sidebar
- Lebar **288 px** terbuka, **126 px** ikon saja; panel menimpa 48 px / 62 px terakhir. Ikon saja otomatis di bawah 1440 px; pilihan disimpan di `umkm.sidebar`. Di bawah 1024 px sidebar jadi laci (`drawer`).
- Item menu: **baris** ikon + label, sejajar vertikal, `gap-14`, label 15 px. Kotak ikon 40×40 px, radius 12 px, `side-tile`, ikon 20 px.
- Item aktif: label putih tebal, kotak ikon putih dengan ikon `side`, cincin putih 35%.
- Jarak antar item 10 px, mulai dari atas; sisa ruang kosong di bawah menu.
- Mode ikon saja: label disembunyikan (tetap ada `aria-label` dan `title`), ikon di tengah.
- Kaki sidebar: "Data aman" (titik hijau) + keterangan cadangan, tombol Kunci aplikasi (bila PIN aktif), tombol **Kecilkan menu / Perluas menu**. Tidak ada tulisan kredit di sini.

### 6.2 Topbar
- Kiri: logo 36 px, **Kerabat Jurnal** + `by Kerabat Koding` (12 px, `fg-muted`) satu baris, tagline 11 px di bawahnya.
- Kanan: tombol bulat ganti tema (34 px, `ctl`), chip pengguna (avatar/logo usaha 26 px + nama usaha, radius 12 px, `ctl`).
- Di bawah 1024 px ada tombol buka menu di kiri.

### 6.3 Kepala halaman
H1 26 px, subjudul 13 px `fg-muted`. Aksi halaman di kanan, rata kanan: baris segmen periode (bila ada), lalu tombol aksi.

### 6.4 Pengguliran
Hanya area isi panel yang bergulir (`overflow-y-auto`, scrollbar tipis). Dokumen tidak boleh bergulir. Tabel besar bergulir di dalam kartunya.

---

## 7. Komponen

### 7.1 Tombol
| Varian | Gaya |
|---|---|
| **Utama** | `bg-primary text-on-primary`, hover `primary-hover`, tinggi 36–44 px, `rounded-md`, 700 |
| **Aksi kepala halaman** | seperti Utama/Sekunder, 11.5 px kapital `tracking-[0.04em]`, ikon 16 px, boleh memuat `<kbd>` pintasan |
| **Sekunder** | `bg-ctl text-ctl-fg`, hover `brightness` naik |
| **Garis** | `border border-line bg-surface`, hover `border-fg` |
| **Bahaya** | `bg-status-error text-on-primary` |
| **Bulat** | 34 px, `rounded-full`, `bg-ctl text-ctl-fg`, ikon 18 px |
Disabled: `opacity-40`, kursor `not-allowed`. Fokus: cincin 3 px `accent`.

### 7.2 Segmen (filter periode)
Kelompok tombol 32 px, `rounded-md`, jarak 4 px. Tidak aktif `bg-ctl text-ctl-fg`; aktif `bg-primary text-on-primary`. Pakai `role="group"` dan `aria-pressed`.

### 7.3 Kartu
- **Kartu** (`rounded-xl border border-line bg-surface shadow-card`): isi putih, padding 12–16 px.
- **Kartu hero** (`rounded-2xl border border-surface/75 bg-surface/50 shadow-hero`): padding 12 px; atas = `Thumb` 92 px + teks (meta, judul, angka 27 px, keterangan); bawah = **blok dalam** `bg-surface/70 rounded-lg` berisi tiga kolom (bilah langkah, penanda, nilai).
- **Kartu status**: kartu dengan garis `status-error` (terlambat) atau `status-warning` (segera). Garis 1 px; isi tetap putih.
- Judul kartu H3, tautan "Lihat Semua" di kanan 12.5 px `accent-fg` bergaris bawah saat hover.

### 7.4 Thumb (ubin lengkung)
Ubin bulat berhiaskan lengkung gradien, ciri khas Kerabat Jurnal. Ukuran 92 px (hero) dan 46 px (kartu), radius 20 / 12 px. Warna: `blue`, `green`, `teal`, `coral`, `amber`, `orange`. Dekoratif (`aria-hidden`). Pemakaian: hero Saldo = `blue`, hero Laba = `green`, Uang Masuk = `teal`, Uang Keluar = `coral`, tagihan terlambat = `orange`, segera = `amber`.

### 7.5 Penanda status
- **Titik status**: lingkaran 26 px `surface-2` berisi titik 9 px: hijau aman, kuning segera, merah terlambat. Selalu dengan `title`.
- **Chip**: pil 22 px, huruf 10.5 px/700; varian hijau, kuning, langit, merah (isi `*/15`, teks `*-fg`).
- **Badge status** (`StatusBadge`): huruf kapital 12 px/600, `tracking-[0.5px]`, `rounded-md`.
- **Bilah langkah**: batang 7 px `rounded-full`, penanda angka bulat di tengah tiap segmen. Warna: hijau, kuning, abu (`line`).

### 7.6 Formulir
Input/select: tinggi 44 px (40 px di tabel/filter), `rounded-md`, `border border-line bg-surface`, hover `border-fg`, fokus `border-fg` + cincin `accent`. Label 14 px/600 di atas, bantuan 12 px `fg-muted`, galat 12 px `status-error-fg` dengan `role="alert"`.

### 7.7 Tabel (`DataTable`)
Dibungkus kartu (`rounded-xl`). Header `bg-surface-2`, 40 px, teks 600. Baris 40 px dengan garis `divider`; hover `surface-2`. Angka rata kanan `tabular-nums`. Pager 48 px di bawah. Urut, cari, paginasi, footer total tetap seperti sebelumnya.

### 7.8 Baris catatan (Catatan Terakhir)
Baris `surface-2` `rounded-md`, jarak 6 px: kotak panah 30 px (`success/15` naik, `error/15` turun), judul 13.5 px/600 + meta 11.5 px, nilai kanan `tabular-nums` berwarna `status-success-fg` / `status-error-fg` dengan tanda `+` / `−`.

### 7.9 Modal
`role="dialog" aria-modal`. `rounded-2xl bg-surface shadow-lg`, latar `scrim/55`. Ukuran `sm` 440, `md` 540, `lg` 680 px. Esc dan klik latar menutup, fokus terjebak di dalam, kembali ke pemicu saat ditutup.

### 7.10 Grafik
Batang berpasang: uang masuk `success`, uang keluar `error`, sudut atas 3 px, garis grid `divider`, sumbu `line`, label sumbu 11–12 px `fg-muted`. Legenda kotak 9 px `rounded-sm`. Tooltip: `surface`, garis `line`, radius 12 px. Grafik wajib punya `role="img"` dan `aria-label` ringkasan angka.

### 7.11 Toast, ErrorBoundary, kosong
Toast dan pesan galat memakai kartu (7.3) dengan warna status. Keadaan kosong: teks tengah, satu kalimat ajakan, tombol Utama bila ada aksi.

---

## 8. Komposisi halaman

| Halaman | Susunan |
|---|---|
| **Beranda** | Kepala (sapaan, periode, segmen, Catat Uang Masuk/Keluar) → 2 hero (Saldo, Laba) → "Bulan Ini" (2 kartu) + "Perlu Diurus" (kartu status) → Grafik + Catatan Terakhir |
| **Uang Masuk & Keluar** | Kepala + aksi → chip filter → `DataTable` dalam kartu |
| **Tagihan** | Kepala + aksi → kartu umur (`AgingCards`) → `DataTable` |
| **Kas & Rekening** | Kepala + aksi → kartu rekening → riwayat |
| **Aset & Anggaran** | Kepala + aksi → tab → daftar kartu + panel samping kartu |
| **Laporan** | Kepala → pemilih periode dan laporan → tabel dalam kartu |
| **Cadangan Data** | Kepala → kartu status cadangan → riwayat |
| **Pengaturan** | Kepala → kartu per bagian (profil, tema, keamanan, data) |
| **Layar kunci, Onboarding** | Kartu tengah `rounded-2xl` di atas gradien halaman, logo di atas judul |

Setiap halaman memakai `PageContainer` (`title`, `subtitle`, `actions`, `header`, `fit`).

---

## 9. Aksesibilitas dan perilaku

- Target klik ≥ 44 px untuk aksi utama (≥ 32 px untuk aksi sekunder di dalam baris).
- Fokus terlihat: cincin 3 px `accent`, offset 2 px.
- Ikon dekoratif `aria-hidden`; tombol hanya ikon wajib `aria-label` dan `title`.
- Gerak: transisi lebar sidebar 200 ms; hilang saat `prefers-reduced-motion`.
- Teks selalu menyertai warna status.

---

## 10. Larangan

1. Hex, `text-white`/`bg-white`, kelas warna bawaan Tailwind, `style` warna di TSX.
2. Radius selain skala di bagian 5; kartu tidak boleh `rounded-md`.
3. Bayangan hitam pekat atau gradien jenuh di dalam isi halaman (gradien hanya untuk bingkai, panel, sidebar, logo, thumb).
4. Font di luar tiga font di bagian 3.
5. Tulisan kredit di kaki sidebar (kredit ada di topbar).
6. Halaman bergulir di level dokumen.
7. Menambah komponen bergaya sendiri tanpa memperbarui dokumen ini.

---

## 11. Berkas terkait

| Berkas | Isi |
|---|---|
| `src/renderer/src/theme/tokens.css` | Semua token warna, terang dan gelap |
| `tailwind.config.js` | Pemetaan token, radius, bayangan |
| `src/renderer/src/styles.css` | Latar, bingkai, panel kaca, thumb |
| `src/renderer/src/components/brand/BrandLogo.tsx` | Logo |
| `src/renderer/src/components/layout/*` | Sidebar, topbar, PageContainer |
| `docs/mockups/dashboard6-glass.html` | Rujukan visual |
