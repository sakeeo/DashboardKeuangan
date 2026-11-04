# Paket Free, Basic, Advance: Rancangan

Tanggal: 2026-11-04. Status: disetujui, rencana implementasi di `docs/superpowers/plans/2026-11-04-license-plans.md`.

## Tujuan

Kerabat Finance dijual dalam dua paket berbayar sekali bayar, Basic dan Advance, dengan masa coba Free 14 hari. Aplikasi tetap offline penuh: tanpa login, tanpa server, tanpa telemetri.

Di luar cakupan: harga, kanal penjualan, alat pembuat kunci, dan ikatan kunci ke perangkat. Alat pembuat kunci adalah sub-proyek terpisah yang wajib selesai sebelum rilis, karena tanpa alat itu tidak ada kunci yang bisa dijual.

## Keputusan

- Pembeda Basic dan Advance adalah modul fitur, tanpa kuota transaksi atau rekening. Alasan: mudah dijelaskan dan pengguna tidak terhenti saat sedang mencatat.
- Trial habis berarti hanya baca, bukan terkunci total. Alasan: pengguna tidak boleh kehilangan akses ke data keuangannya sendiri.
- Sekali bayar dengan kunci bertanda tangan Ed25519 yang diverifikasi di perangkat. Langganan dengan cek online ditolak karena melanggar prinsip Zero Cloud.
- Kunci tidak diikat ke perangkat. Nama pembeli tampil di Pengaturan sebagai penangkal berbagi kunci. Alasan: pembeli tidak perlu mengirim ID perangkat atau meminta kunci baru saat ganti komputer.

## Paket

| Fitur | Free 14 hari | Basic | Advance |
|---|---|---|---|
| Dashboard, daftar perhatian | Ya | Ya | Ya |
| Kas, rekening, transaksi, saldo awal | Ya | Ya | Ya |
| Pelanggan/pemasok, invoice, tagihan, pelunasan, umur piutang/utang | Ya | Ya | Ya |
| Cetak invoice dan tagihan | Ya | Ya | Ya |
| Modal dan prive | Ya | Ya | Ya |
| Laba Rugi, Neraca, Arus Kas | Ya | Ya | Ya |
| Ekspor Excel/PDF laporan di atas | Ya | Ya | Ya |
| Tutup buku tahunan | Ya | Ya | Ya |
| Cadangan dan pemulihan, PIN, profil usaha, logo | Ya | Ya | Ya |
| Jumlah usaha | Banyak | 1 | Banyak |
| Daftar aset baru | Ya | Tidak | Ya |
| Atur anggaran | Ya | Tidak | Ya |
| Rekonsiliasi bank | Ya | Tidak | Ya |
| Buku Besar, Neraca Saldo, dan ekspornya | Ya | Tidak | Ya |
| Jurnal manual, kelola akun (COA) | Ya | Tidak | Ya |
| Kunci periode | Ya | Tidak | Ya |

Tutup buku serta modal dan prive masuk Basic karena pembukuan Basic tidak bisa benar secara akuntansi tanpa keduanya.

Tab "Tutup Buku & Kunci Periode" berada di dalam Akuntansi Lanjutan. Di Basic, halaman ini tetap terbuka pada tab itu, sedangkan tab lain dan tombol kunci periode berlabel "Advance".

Multi usaha sudah ada di branch `feat/multi-brand`. Cetak dokumen (`2026-11-04-print-documents-design.md`) belum diimplementasikan, dan aturan paketnya berlaku saat fitur itu masuk. Rekonsiliasi bank saat ini hanya tersedia sebagai channel IPC tanpa halaman, jadi pembatasannya hanya di router.

## Status lisensi

Fungsi murni `resolveEntitlement(input, now)` menghasilkan `{ plan, readOnly, readOnlyReason, trialDaysLeft, issuedTo }`.

| Kondisi | `plan` | `readOnly` |
|---|---|---|
| Tanpa kunci, hari ke-1 sampai ke-14 | `trial` | `false` |
| Tanpa kunci, setelah 14 hari | `trial` | `true` |
| Kunci Basic valid | `basic` | `false` |
| Kunci Advance valid | `advance` | `false` |

Hak fitur `trial` sama dengan `advance`. Hari ke-1 adalah tanggal `trialStartedAt`.

## Aturan hanya baca

Saat `readOnly` bernilai `true`:

- Boleh: semua channel baca, termasuk laporan Advance, `export:report`, `auth:*`, `system:*`, `license:*`, `backup:*` (termasuk `backup:restore` dan `backup:restoreLatest`), `brands:list`, `brands:switch`, dan `billing:print`.
- Diblokir: semua channel tulis lain, termasuk `data:reset`, `asset:runDepreciation`, dan `brands:create`, `brands:rename`, `brands:delete`.

Pemasangan yang belum selesai onboarding saat trial habis harus mengaktifkan kunci dulu, karena `business:setup` termasuk channel tulis.

## Turun dari trial ke Basic

Tidak ada data yang dihapus. Jurnal dari trial tetap masuk laporan.

- Aset: `asset:list`, `asset:runDepreciation`, dan `asset:dispose` tetap terbuka di Basic agar Neraca tetap benar. Hanya `asset:register` dan `asset:suggestAccounts` yang khusus Advance.
- Anggaran: `budget:vsActual` dan ekspor `budget` tetap terbuka. `budget:set` dan `budget:remove` khusus Advance. Halaman Anggaran hanya baca bila ada data, dan menampilkan ajakan upgrade bila kosong.
- Jurnal manual dari trial tetap memengaruhi laporan, tetapi daftar dan pembaliknya hanya tersedia di Advance.
- Banyak usaha: saat aktivasi Basic dengan lebih dari 1 usaha, pengguna memilih 1 usaha aktif, disimpan sebagai `basicBrandId`. Usaha lain tetap bisa dibuka lewat `brands:switch`, tetapi berlaku aturan hanya baca. Pilihan ini tidak bisa diubah sendiri setelah aktivasi selain dengan upgrade ke Advance.

## Peta channel

`src/main/services/license/channel-rules.ts` berisi `Record<ApiChannel, { minPlan: 'basic' | 'advance'; write: boolean }>`. Tipe `Record` membuat channel baru gagal dikompilasi sampai diklasifikasikan.

Khusus Advance:

- `asset:register`, `asset:suggestAccounts`
- `budget:set`, `budget:remove`
- `reconciliation:statement`, `reconciliation:mark`, `reconciliation:unmark`, `reconciliation:summary`
- `report:trialBalance`, `ledger:get`
- `journal:list`, `journal:getLines`, `journal:postManual`, `journal:reverse`
- `coa:createAccount`, `coa:rename`, `coa:setActive`
- `period:lock`, `period:unlock`
- `brands:create`

Semua channel lain berlevel `basic`, termasuk `period:list` dan `fiscal:close`.

`export:report` berlevel `basic` dengan pemeriksaan tambahan di `checkChannel`: jenis `trialBalance` dan `ledger` memerlukan Advance. Alur `fiscal:close` dan `asset:dispose` di renderer sudah diperiksa dan tidak memanggil channel khusus Advance.

## Arsitektur

- `src/main/services/license/license-key.ts`: verifikasi kunci, murni. Format `base64url(payload).base64url(signature)`, dengan payload `{ plan, issuedTo, issuedAt, id }`. Kunci publik disimpan sebagai konstanta dan disuntik agar pengujian bisa memakai pasangan kunci sendiri. Kunci privat tidak pernah masuk repositori atau installer.
- `src/main/services/license/license-store.ts`: baca dan tulis `userData/license.json` berisi `{ trialStartedAt, lastSeen, key, basicBrandId }`, dengan path berkas yang disuntik seperti `BrandRegistry`. Berkas berada di luar DB usaha, sehingga reset data, pemulihan cadangan, dan ganti usaha tidak mengubah status lisensi.
- `src/main/services/license/entitlement.ts`: `resolveEntitlement` dan pemeriksaan channel.
- `src/main/services/license/license-manager.ts`: memegang status berjalan dan aktivasi.
- `src/main/ipc/license.ipc.ts`: `license:status` dan `license:activate { key, brandId? }`. Prefiks `license:` masuk `openPrefixes` di `src/main/index.ts`.
- `createRouter` menerima `entitlement` opsional. Urutan pemeriksaan: kunci aplikasi (`AUTH_LOCKED`), lalu paket, lalu validasi input dan handler. Peta channel mencakup semua channel, sehingga semua penegakan ada di satu titik.

Waktu trial dihitung dari `max(now, lastSeen)` agar memundurkan jam tidak memperpanjang trial. `lastSeen` diperbarui saat aplikasi mulai dan pada `license:status`. Status dihitung ulang pada setiap panggilan IPC, sehingga trial yang habis saat aplikasi terbuka langsung berlaku.

## Galat

- `PLAN_REQUIRED`: channel memerlukan paket lebih tinggi.
- `READ_ONLY`: channel tulis diblokir karena trial habis atau usaha bukan usaha aktif Basic.
- `LICENSE_INVALID`: kunci rusak atau tanda tangan salah.
- `LICENSE_DOWNGRADE`: kunci Basic dimasukkan saat kunci Advance sudah aktif. Ditolak, kunci lama dipertahankan.
- `LICENSE_BRAND_REQUIRED`: kunci Basic dimasukkan dengan lebih dari 1 usaha tanpa `brandId`.

## UI

- Pengaturan > Lisensi: paket aktif, nama pembeli, sisa hari trial, kolom kunci, tombol Aktifkan.
- Banner sisa hari tampil di 3 hari terakhir trial. Banner hanya baca tampil permanen saat `readOnly` bernilai `true`, dengan tautan ke Pengaturan > Lisensi.
- Menu khusus Advance tetap tampil di Basic dengan label "Advance". Membukanya menampilkan modal perbandingan paket, bukan halaman kosong.
- Galat `PLAN_REQUIRED` dan `READ_ONLY` ditangani terpusat di klien IPC renderer dan menampilkan modal atau pesan yang sesuai.
- Saat `readOnly` bernilai `true`, tombol tulis utama dinonaktifkan. Router tetap menjadi penegak utama.
- Aktivasi Basic dengan lebih dari 1 usaha menampilkan pemilih usaha aktif dan peringatan bahwa usaha lain menjadi hanya baca.

## Kasus tepi

- `license.json` tidak ada: dianggap pemasangan baru dan trial dimulai. Pemasangan lama yang diperbarui mendapat 14 hari penuh sejak pembaruan pertama dibuka.
- `license.json` rusak: `readOnly` bernilai `true` dengan pesan untuk memasukkan kunci. Berkas rusak tidak memulai trial baru.
- Jam dimundurkan: hari trial tetap dihitung dari `lastSeen`.
- Pemulihan cadangan lama: status lisensi tidak berubah.
- Basic ke Advance: masukkan kunci Advance, `basicBrandId` diabaikan, dan semua usaha menjadi bisa ditulis.

## Batasan yang diterima

Penegakan offline tidak bisa mencegah semua penyalahgunaan. Menghapus `license.json` mengulang trial, aplikasi yang di-patch bisa melewati pemeriksaan, dan kunci bisa dibagikan. Tanda tangan Ed25519 hanya mencegah orang membuat kunci palsu tanpa mengubah aplikasi. Ikatan perangkat dan cek online sengaja tidak dipakai.

## Dokumen yang diperbarui

`docs/PRD.md`, `docs/SECURITY.md`, dan `README.md` ditambah penjelasan paket dan lisensi. Klaim tanpa login, tanpa cloud, dan tanpa telemetri tetap berlaku.

## Pengujian

- Vitest `license-key`: kunci valid, tanda tangan salah, payload diubah, format rusak.
- Vitest `resolveEntitlement`: hari ke-1, hari ke-14, hari ke-15, jam mundur, setiap paket.
- Vitest `license-store`: berkas tidak ada, berkas rusak.
- Vitest `channel-rules` dan router: setiap kombinasi paket dan `readOnly`, urutan terhadap `AUTH_LOCKED`, `export:report` per jenis, usaha non-aktif pada Basic.
- Vitest renderer: banner, modal paket, halaman Lisensi.
- E2E: aktivasi kunci uji, channel tulis diblokir setelah trial habis, ekspor dan cadangan tetap jalan saat hanya baca.
