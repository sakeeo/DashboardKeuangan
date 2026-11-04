# PROGRESS V2

Aturan: centang `[x]` setelah `Verify` hijau dan commit selesai. Tulis satu baris: `hash — perintah tes — hasil`. Jangan menjalankan ulang tes task yang sudah `[x]`.

## U1 Tema
- [x] U1.1 Token tema + codemod + guard — 5ee85bd — `vitest tests/theme tests/copy tests/renderer` 44 pass
- [x] U1.2 ThemeStore + pemilih tema + tes kontras — `vitest tests/theme` 37 pass
- [x] Gate U1 — `vitest tests/theme tests/copy` 38 pass + typecheck bersih

## U2 Profil Usaha
- [x] U2.1 Migrasi 005 + profil + logo + IPC — `vitest tests/business tests/cash/ipc.test.ts tests/database tests/backup` pass
- [x] U2.2 Halaman Pengaturan + Header profil — `vitest tests/settings tests/renderer/app-shell.test.tsx tests/copy` 15 pass
- [x] Gate U2 — `vitest tests/business tests/settings` pass + typecheck bersih

## U3 Layout & Tabel
- [x] U3.1 Shell + PageContainer + table-model — `vitest tests/table tests/renderer/app-shell.test.tsx` 13 pass
- [x] U3.2 DataTable — `vitest tests/table/data-table.test.tsx` 9 pass
- [x] U3.3 DataTable pada transaksi, tagihan, kas, aset, anggaran — `vitest tests/cash tests/renderer tests/copy` 78 pass
- [x] U3.4 DataTable pada akuntansi lanjutan + laporan datar — `vitest tests/reports tests/renderer tests/copy` 91 pass
- [x] Gate U3 — `vitest tests/table tests/renderer` pass + typecheck bersih

## U4 Dashboard
- [x] U4.1 Dashboard layar penuh — `vitest tests/renderer/dashboard* tests/renderer/app-shell tests/copy` 17 pass
- [x] Gate U4 — `vitest tests/renderer/dashboard*` pass + typecheck bersih

## U5 Kop Laporan
- [x] U5.1 Kop laporan dari profil — `vitest tests/reports tests/renderer/report-table.test.tsx` 53 pass
- [x] Gate U5 — `vitest tests/reports` pass + typecheck bersih

## U6 Pengerasan
- [x] U6.1 Modal bersama — `vitest tests/ui tests/renderer tests/settings tests/copy tests/table` 92 pass
- [x] U6.2 Pengerasan UX — `vitest tests/ui tests/table tests/renderer tests/copy tests/settings` 99 pass
- [x] U6.3 E2E tanpa-scroll + tema + dokumentasi — `playwright test tests/e2e` 36 pass
- [x] Gate Akhir — vitest penuh 87 file / 360 tes pass, typecheck bersih, build OK, playwright 36 pass, pack OK
