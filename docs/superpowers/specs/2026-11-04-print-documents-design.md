# Cetak Invoice dan Tagihan Pemasok: Rancangan

> **Revisi:** mode cetak ke printer dibatalkan. Fitur ini hanya Simpan PDF. Kanal IPC jadi `billing:pdf` `{ kind, id }`, tanpa `mode`, tanpa `webContents.print()`, tanpa tombol Cetak. Bagian di bawah yang menyebut cetak ke printer sudah tidak berlaku.

Tanggal: 2026-11-04. Status: disetujui, menunggu rencana implementasi.

## Tujuan

Pengguna bisa menyimpan PDF atau mencetak ke printer untuk dua jenis dokumen yang dikelola `src/main/services/billing/documents.ts`: invoice ke pelanggan dan tagihan dari pemasok. Keduanya memakai tata letak yang sama persis.

Di luar cakupan: nomor rekening/instruksi pembayaran (belum ada field-nya), kwitansi pembayaran, cetak laporan, templat yang bisa dipilih.

## Keputusan

Satu templat HTML/CSS A4 yang dirender di window Electron tersembunyi. `printToPDF` untuk Simpan PDF dan `webContents.print()` untuk printer, sehingga tampilan keduanya pasti sama. Pendekatan pdfkit untuk keduanya ditolak: tata letak harus dihitung manual dan cetak langsung ke printer butuh jalan memutar.

## Komponen

- `src/main/services/print/document-html.ts`: fungsi murni `renderDocumentHtml(kind, detail, header): string`.
  - Isi: kop (logo, nama, alamat, kontak dari `headerLines` dan `decodeLogo` di `export/header.ts`), judul ("Invoice" atau "Tagihan Pemasok"), nomor, tanggal, jatuh tempo, nama pihak, tabel item, total, dibayar, sisa, catatan.
  - Status `VOID` diberi tanda teks "BATAL", dokumen lunas diberi "LUNAS". Status tidak bergantung pada warna saja.
  - Semua teks dari data di-escape HTML. Logo yang tidak valid dilewati.
- `src/main/services/print/document-printer.ts`: membuka `BrowserWindow` tersembunyi dengan `sandbox` aktif, tanpa integrasi Node, JavaScript dinonaktifkan. `mode: 'pdf'` memakai `printToPDF` (A4, margin 15 mm), `mode: 'print'` memakai `webContents.print()`. Jendela ditutup di `finally`. Jendela dan dialog disuntik lewat `deps`.
- IPC `billing:print` `{ kind, id, mode }` di `billing.ipc.ts`, hanya saat terbuka. Mode PDF membuka dialog simpan dengan nama bawaan `Invoice-<nomor>.pdf` (atau `Tagihan-<nomor>.pdf`), pola sama dengan `registerReports`.
- Renderer: dua tombol "PDF" dan "Cetak" di kolom Aksi tiap baris halaman Tagihan (invoice dan tagihan pemasok). Menu dropdown ditolak karena `DataTable` memotong elemen yang meluber pada baris terakhir.

## Alur dan galat

- Data dokumen dan profil usaha dibaca di main (`getDoc` plus profil usaha), HTML dirender, lalu dicetak. Renderer hanya mengirim `kind`, `id`, `mode`.
- Toast: "PDF tersimpan" atau "Dikirim ke printer". Simpan dibatalkan: diam. Printer tidak ada atau gagal: toast galat yang jelas.
- Dokumen tidak ditemukan memunculkan `NOT_FOUND` yang sudah ada.
- Kop otomatis memakai profil brand aktif, sehingga cocok dengan rancangan multi brand tanpa kode tambahan.

## Pengujian

- Vitest `renderDocumentHtml`: escape HTML, tanda BATAL/LUNAS, format Rupiah, logo tidak valid, nama berkas.
- Vitest pencetak dengan jendela palsu: mode pdf dan print, jendela selalu ditutup saat galat.
- Vitest renderer: tombol Cetak dan menunya.
- Tanpa e2e, karena dialog printer tidak bisa diotomasi.
