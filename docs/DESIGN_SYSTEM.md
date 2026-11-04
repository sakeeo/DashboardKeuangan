# Sistem Desain UI/UX (DESIGN_SYSTEM.md)
## Verdana Health Design System — Edisi UMKM Finance Desktop

**Sistem Desain:** Verdana Health Design System  
**Karakter Visual:** Tenang, Presisi Klinis, Terpercaya, dan Menenangkan (*Calm, Trustworthy, Precision Tempered by Warmth*).  
**Fondasi:** Deep Navy & Soft Sage Green, tipografi jernih (Plus Jakarta Sans, DM Sans, Fira Code), serta elevasi bayangan difus yang lembut.  
**Basis Teknologi:** Tailwind CSS v3/v4 + shadcn/ui + Radix UI Primitives + Lucide Icons.

---

## 1. Ikhtisar & Filosofi Desain

Verdana Health adalah sistem desain yang dibangun dengan prinsip kejelasan tinggi, keterbacaan (*readability*), aksesibilitas, dan rasa ketenangan bagi pengguna saat mengelola angka-angka penting.

Penerapannya pada aplikasi desktop finansial menghadirkan suasana pembukuan yang tertib dan bebas stres:
1. **Kontras Dominan Navy & Putih:** Menjadi ritme visual utama untuk menghadirkan ketegasan dan kepastian angka.
2. **Sentuhan Sage Green:** Dialokasikan secara eksklusif untuk elemen interaktif, CTA, tautan penting, dan status finansial positif.
3. **Ruang Bernapas yang Dermawan (*Generous Whitespace*):** Antarmuka keuangan tidak boleh terasa sesak (*cramped*), mengutamakan struktur yang lapang dengan kelipatan spasi 8px.
4. **Presisi Numerik dengan Fira Code:** Seluruh data saldo, nominal Rupiah, dan kode akun buku besar menggunakan font monospaced Fira Code dengan `tabular-nums` agar sejajar lurus secara vertikal.

---

## 2. Palet Warna (Colors)

| Token Desain | Nilai HEX / Alpha | Penggunaan Konteks |
|---|---|---|
| **Primary Navy** | `#0F172A` | Tombol aksi utama, header kuat, teks label, border input fokus |
| **Secondary Slate** | `#64748B` | Teks sekunder, deskripsi, garis batas tabel umum |
| **Tertiary Sage** | `#059669` | Link interaktif, tombol CTA highlight, penanda positif |
| **Background** | `#F8FAFC` | Latar belakang seluruh halaman kanvas aplikasi |
| **Surface Default** | `#FFFFFF` | Latar belakang kartu (*card*), modal, dan kontainer formulir |
| **Success** | `#22C55E` | Pemasukan (*income*), saldo sehat, jurnal berpasangan seimbang |
| **Warning** | `#EAB308` | Faktur mendekati jatuh tempo, anggaran > 80%, status pending |
| **Error** | `#EF4444` | Pengeluaran (*expense*), utang jatuh tempo, jurnal selisih, aksi destruktif |
| **Info** | `#0EA5E9` | Transfer antar rekening, informasi rekonsiliasi, fitur panduan |

---

## 3. Tipografi (Typography)

Sistem tipografi menggunakan 3 font terpilih:
- **Headline Font:** `Plus Jakarta Sans` (Tegas, modern, dan berkepribadian tenang)
- **Body Font:** `DM Sans` (Keterbacaan teks panjang yang sangat tinggi)
- **Mono Font:** `Fira Code` (Penjajaran angka finansial dan kode akuntansi)

### 3.1 Skala & Hierarki Tipografi

```text
Display    : Plus Jakarta Sans 40px Bold     | Line Height: 1.15
H1         : Plus Jakarta Sans 32px Bold     | Line Height: 1.2
H2         : Plus Jakarta Sans 24px Semibold | Line Height: 1.25
H3         : Plus Jakarta Sans 20px Semibold | Line Height: 1.3
H4         : Plus Jakarta Sans 16px Medium   | Line Height: 1.35
Body LG    : DM Sans 18px Regular            | Line Height: 1.6
Body       : DM Sans 16px Regular            | Line Height: 1.6
Body SM    : DM Sans 14px Regular            | Line Height: 1.5
Caption    : DM Sans 12px Medium             | Line Height: 1.4
Code/Nums  : Fira Code 14px Regular          | Line Height: 1.6 (font-mono tabular-nums)
```

### 3.2 Pemformatan Angka Finansial (IDR)
Seluruh angka nominal Rupiah diformat dengan Fira Code (`tabular-nums`):

```typescript
// src/renderer/src/lib/currency.ts
export function formatIDR(amount: number, options?: { showSign?: boolean; accountingFormat?: boolean }): string {
  const isNegative = amount < 0;
  const absVal = Math.abs(amount);
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absVal);

  if (options?.accountingFormat && isNegative) {
    return `(${formatted})`;
  }
  return isNegative ? `-${formatted}` : (options?.showSign ? `+${formatted}` : formatted);
}
```

---

## 4. Sistem Spasi & Skala Grid (Spacing)

Unit Dasar: **8px**

| Token Spasi | Ukuran | Penerapan |
|---|---|---|
| **xs** | `4px` | Celah ikon inline, jarak elemen mikro |
| **sm** | `8px` | Padding komponen rapat, jarak checkbox ke label |
| **md** | `16px` | Padding default kontainer, spasi input |
| **lg** | `24px` | Padding kartu (*card padding*), margin form |
| **xl** | `32px` | Jarak antar bagian (*section gaps*) |
| **2xl** | `48px` | Jarak antar layout seksyen utama |
| **3xl** | `64px` | Spasi level halaman (*page-level spacing*) |

---

## 5. Sudut Kelengkungan (Border Radius)

| Token Radius | Nilai | Penerapan |
|---|---|---|
| **sm** | `4px` | Badge status, tag kecil, chips, checkbox |
| **DEFAULT** | `8px` | Tombol, kartu (*cards*), field input, tooltip |
| **md** | `12px` | Jendela modal dialog, panel dropdown |
| **lg** | `16px` | Kontainer besar, kartu sorotan hero |
| **full** | `9999px` | Avatar, indikator radio button, pill navigasi |

---

## 6. Elevasi & Bayangan (Elevation)

Bayangan dibuat lembut dan terdifusi (*diffused shadows*) dengan nuansa tenang:

| Level | Spesifikasi Bayangan | Penerapan |
|---|---|---|
| **sm** | `1px offset, 3px blur, #0F172A at 3%` | Tombol, filter chips |
| **DEFAULT** | `2px offset, 6px blur, #0F172A at 5%` | Kartu tabel, menu dropdown |
| **md** | `4px offset, 16px blur, #0F172A at 7%` | Kartu metrik elevated, popover |
| **lg** | `8px offset, 32px blur, #0F172A at 10%` | Modal konfirmasi, lembar samping (*sheet*) |

---

## 7. Spesifikasi Komponen (Components)

### 7.1 Tombol (Buttons)

#### Varian
- **Primary:** Background `#0F172A`, Teks `#FFFFFF`, tanpa border. Hover: `#020617`.
- **Secondary:** Background transparan, Teks `#0F172A`, 1px border `#0F172A`. Hover: `#0F172A0A`.
- **Ghost:** Background transparan, Teks `#475569`, tanpa border. Hover: `#F1F5F9`.
- **Destructive:** Background `#EF4444`, Teks `#FFFFFF`, tanpa border. Hover: `#DC2626`.

#### Ukuran
- **sm:** Padding `6px 14px`, Font `14px`, Tinggi `32px`.
- **md:** Padding `10px 22px`, Font `14px`, Tinggi `42px`.
- **lg:** Padding `12px 28px`, Font `16px`, Tinggi `48px`.

#### Status Disabled
- Opacity `0.4`, kursor `not-allowed`, semua transisi hover dan focus ditiadakan.

---

### 7.2 Kartu (Cards)
- **Default Card:** Background `#FFFFFF`, 1px border `#E2E8F0`, tanpa bayangan, radius `8px`, padding `24px`.
- **Elevated Card:** Background `#FFFFFF`, tanpa border, bayangan level `md`, radius `8px`, padding `24px`.
- **Header Bar Opsional:** Strip header berwarna `#0F172A` dengan teks putih untuk label kategori modul finansial (border-radius `8px 8px 0 0`).

---

### 7.3 Formulir Input (Inputs)
- **Dimensi:** Tinggi `42px`, Padding `10px 14px`, Radius `8px`.
- **Default:** 1px border `#E2E8F0`, background `#FFFFFF`, tanpa bayangan.
- **Hover:** 1px border `#0F172A`, background `#FFFFFF`.
- **Focus:** 2px border `#0F172A`, background `#FFFFFF`, ring bayangan `3px #0F172A18`.
- **Error:** 2px border `#EF4444`, background `#FFFFFF`, ring bayangan `3px #EF444418`.
- **Disabled:** 1px border `#E2E8F0`, background `#F1F5F9`, kursor disabled.
- **Label:** DM Sans 14px/500, warna `#0F172A`, margin bawah `6px`.
- **Helper Text:** DM Sans 12px/400, warna `#475569`, margin atas `4px`.
- **Error Text:** DM Sans 12px/400, warna `#EF4444`, margin atas `4px`.

---

### 7.4 Chips & Badge Status
- **Dimensi:** Padding `4px 12px`, Radius `4px`, Font `12px/500`, Uppercase, Letter Spacing `0.5px`.
- **Filter Inactive:** Background `#F8FAFC`, Teks `#0F172A`, 1px border `#E2E8F0`.
- **Filter Active:** Background `#0F172A`, Teks `#FFFFFF`, tanpa border.
- **Status Success (Lunas / Seimbang):** Background `#22C55E15`, Teks `#16A34A`, tanpa border.
- **Status Warning (Jatuh Tempo):** Background `#EAB30815`, Teks `#CA8A04`, tanpa border.
- **Status Error (Selisih / Overdue):** Background `#EF444415`, Teks `#DC2626`, tanpa border.

---

### 7.5 Baris Tabel & Daftar (Lists & Table Rows)
- **Tinggi Baris:** `48px`, Padding `8px 16px`, Garis pemisah 1px `#F1F5F9`.
- **Hover State:** Background `#F8FAFC`.
- **Active State:** Background `#0F172A06`.
- **Tipografi Sel:** DM Sans 16px/400 untuk teks keterangan, DM Sans 14px/400 `#475569` untuk rincian subteks, dan Fira Code 14px `tabular-nums text-right` untuk nilai mata uang.

---

### 7.6 Komponen Pemilihan (Checkboxes & Radio Buttons)

#### Checkbox
- **Ukuran:** `18px x 18px`, Radius `4px`.
- **Unchecked:** Border 1.5px `#CBD5E1`, background `#FFFFFF`.
- **Checked:** Background `#0F172A`, border none, icon tanda centang `#FFFFFF`.
- **Indeterminate:** Background `#0F172A`, garis horizontal `#FFFFFF`.
- **Disabled:** Opacity 40%, kursor disabled.
- **Jarak ke Label:** `8px`.

#### Radio Button
- **Ukuran:** `18px x 18px`, Radius `full` (lingkaran).
- **Unchecked:** Border 1.5px `#CBD5E1`, background `#FFFFFF`.
- **Selected:** Border 2px `#0F172A`, titik lingkaran tengah `8px #0F172A`.
- **Disabled:** Opacity 40%, kursor disabled.
- **Jarak ke Label:** `8px`.

---

### 7.7 Tooltip
- **Background:** `#0F172A`.
- **Teks:** `#F8FAFC`, DM Sans 12px/400.
- **Dimensi:** Padding `6px 12px`, Radius `8px`, panah segitiga `6px` senada dengan background.
- **Lebar Maksimal:** `240px`.
- **Animasi Tampil:** Delay `150ms` saat muncul, `0ms` saat kursor keluar.

---

## 8. Panduan Wajib: Do's and Don'ts

1. **DO:** Jadikan kontras Navy (`#0F172A`) + Putih (`#FFFFFF`) sebagai ritme visual utama; warna Sage Green (`#059669`) hanya dipakai untuk aksi interaktif positif dan penanda saldo surplus.
2. **DO:** Berikan ruang kosong (*generous whitespace*) yang lapang — antarmuka keuangan harus selalu memberikan ketenangan mental kepada pengguna.
3. **DO:** Gunakan sudut kelengkungan lembut konsisten (`8px`) pada tombol, kartu, dan field formulir untuk nuansa bersahabat.
4. **DON'T:** Jangan memasukkan warna neon tajam atau gradien jenuh — sistem desain Verdana Health mengutamakan ketenangan klinis (*clinical calm*).
5. **DON'T:** Jangan menggunakan font dekoratif atau font kondensasi sempit; Plus Jakarta Sans dan DM Sans dipilih karena keterbacaan tinggi di segala ukuran layar desktop.
6. **DO:** Gunakan label chip berhuruf kapital (*uppercase*) dengan *letter-spacing* `0.5px` untuk tampilan tag status yang rapi dan berwibawa.
7. **DON'T:** Jangan memenuhi dasbor dengan tabel padat sekaligus; gunakan teknik pengungkapan bertahap (*progressive disclosure*), kartu accordion, dan dialog terpandu.
8. **DO:** Pasangkan ikon Lucide yang bermakna di samping teks aksi untuk mempermudah identifikasi visual.
9. **DON'T:** Jangan menggunakan bayangan jatuh (*drop shadow*) hitam pekat atau berat; gunakan sistem elevasi difus 3%–10% berbasis `#0F172A`.
10. **DO:** Pastikan seluruh data buku besar, mutasi rekening, dan rekonsiliasi kas menggunakan **Fira Code** agar seluruh digit angka sejajar lurus secara tabular (*tabular numerals alignment*).

---

## 9. Konfigurasi Tailwind CSS (Design Tokens Mapping)

Potongan konfigurasi untuk `tailwind.config.js`:

```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./src/renderer/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0F172A',
          hover: '#020617',
          muted: '#0F172A0A',
        },
        slate: {
          secondary: '#64748B',
          subtle: '#475569',
          border: '#E2E8F0',
          divider: '#F1F5F9',
        },
        sage: {
          DEFAULT: '#059669',
          dark: '#047857',
        },
        background: '#F8FAFC',
        surface: '#FFFFFF',
        status: {
          success: '#22C55E',
          warning: '#EAB308',
          error: '#EF4444',
          info: '#0EA5E9',
        },
      },
      fontFamily: {
        headline: ['Plus Jakarta Sans', 'sans-serif'],
        body: ['DM Sans', 'sans-serif'],
        mono: ['Fira Code', 'monospace'],
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        '2xl': '48px',
        '3xl': '64px',
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '8px',
        md: '12px',
        lg: '16px',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 3px rgba(15, 23, 42, 0.03)',
        DEFAULT: '0 2px 6px rgba(15, 23, 42, 0.05)',
        md: '0 4px 16px rgba(15, 23, 42, 0.07)',
        lg: '0 8px 32px rgba(15, 23, 42, 0.10)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
```
