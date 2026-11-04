# PROGRESS

Aturan: centang `[x]` setelah `Verify` hijau dan commit selesai. Tulis satu baris: `hash — perintah tes — hasil`. Jangan menjalankan ulang tes task yang sudah `[x]`.

## T1 Fondasi
- [x] T1.1 Scaffold — a59b6dc — vitest sanity, typecheck, electron-vite build — hijau
- [x] T1.2 Koneksi, migrator, ABI — 0173a4e — vitest tests/database/migrator.test.ts — 3 lulus
- [x] T1.3 Skema + trigger — 429754e — vitest tests/database/schema.test.ts — 3 lulus
- [x] T1.4 Util, seed COA, BusinessService — 9e94624 — vitest tests/shared/money.test.ts tests/business/setup.test.ts — 6 lulus
- [x] T1.5 Kerangka IPC — 79ed16a — vitest tests/ipc/router.test.ts — 3 lulus
- [x] T1.6 Shell renderer — 63f4067 — vitest tests/renderer/app-shell.test.tsx — 3 lulus
- [x] Gate T1 — vitest 5 berkas 15 tes lulus, typecheck bersih, electron-vite build sukses

## T2 Mesin Akuntansi
- [x] T2.1 AccountService — 9f6b9f9 — vitest tests/accounting/account.service.test.ts — 6 lulus
- [x] T2.2 PeriodService — 4068f0c — vitest tests/accounting/period.service.test.ts — 3 lulus
- [x] T2.3 AccountingEngine — 4068f0c (satu commit dengan T2.2) — vitest tests/accounting/engine.test.ts — 8 lulus
- [x] T2.4 LedgerService — 66174d5 — vitest tests/accounting/ledger.service.test.ts — 6 lulus
- [x] T2.5 ReversalService — 66174d5 — vitest tests/accounting/reversal.service.test.ts — 5 lulus
- [x] T2.6 Suite invarian — 66174d5 — vitest tests/accounting/invariants.test.ts — 1 lulus
- [x] Gate T2 — vitest tests/accounting --coverage 29 tes lulus, cakupan baris 96,21% (>=95), typecheck bersih

## T3 Kas & Transaksi
- [x] T3.1 FinancialAccountService — 330cf3a — vitest tests/cash/financial-account.test.ts — 4 lulus
- [x] T3.2 OpeningBalanceService — 243bb12 — vitest tests/cash/opening-balance.test.ts — 5 lulus
- [x] T3.3 TransactionService.create — 02fda69 — vitest tests/cash/transaction.create.test.ts — 7 lulus
- [x] T3.4 TransactionService.reverse/list — 02fda69 (satu commit dengan T3.3) — vitest tests/cash/transaction.reverse-list.test.ts — 4 lulus
- [x] T3.5 Rekonsiliasi — 4c5ec3a — vitest tests/cash/reconciliation.test.ts tests/database/schema.test.ts (27 tabel) — lulus
- [x] T3.6 Container + IPC T3 — c2670d1 — vitest tests/cash/ipc.test.ts tests/renderer/ui-kit.test.tsx — 7 lulus; impacts router+setup lulus
- [x] T3.7 UI Onboarding — 6f49126 — vitest tests/renderer/onboarding*.test.ts(x) — 5 lulus
- [x] T3.8 UI Catat transaksi — d2c936a — vitest tests/renderer/quick-entry*.test.ts(x) + app-shell — 7 lulus
- [x] Gate T3 — vitest tests/cash 27 tes lulus, typecheck bersih (setelah perbaikan tipe InOf/ParsedOf), impacted ipc+renderer 46 tes lulus

## T4 Piutang & Utang
- [x] T4.1 PartyService — 3b4b91b — vitest tests/billing/party.test.ts shared.test.ts — lulus
- [x] T4.2 InvoiceService — a7e031a — vitest tests/billing/invoice.test.ts — 5 lulus
- [x] T4.3 BillService — c2f22cb — vitest tests/billing/bill.test.ts — 5 lulus
- [x] T4.4 SettlementService — 9e9f162 — vitest tests/billing/settlement.test.ts — 6 lulus
- [x] T4.5 Overdue + aging — 8733715 — vitest tests/billing/aging.test.ts — 3 lulus
- [x] T4.6 IPC T4 — da0ecde — vitest tests/billing/ipc.test.ts + cash/ipc + ipc/router — 8 lulus
- [x] T4.7 UI Tagihan — 98b4811 — vitest tests/renderer/billing.test.ts pay-modal.test.tsx + app-shell — 9 lulus
- [x] Gate T4 — vitest tests/billing 29 tes lulus, typecheck bersih

## T5 Modal, Aset, Anggaran
- [x] T5.1 EquityService — 100c9fa — vitest tests/equity + impacts cash/transaction.* — 5 + 11 lulus
- [x] T5.2 AssetService — 151786c — vitest tests/assets/asset.test.ts — 8 lulus
- [x] T5.3 Pelepasan aset — 151786c (satu commit dengan T5.2) — vitest tests/assets/disposal.test.ts — 6 lulus
- [x] T5.4 BudgetService — 0be1508 — vitest tests/budget/budget.test.ts — 5 lulus
- [x] T5.5 IPC T5 — 0edfe13 — vitest tests/assets/ipc.test.ts + cash/billing ipc — 7 lulus
- [x] T5.6 UI Aset & Anggaran — e95dde5 — vitest tests/renderer/budget-ui.test.ts + app-shell — 5 lulus
- [x] Gate T5 — vitest equity+assets+budget 26 lulus, typecheck bersih

## T6 Laporan
- [x] T6.1 Laba Rugi — 5e7d015 — vitest tests/reports/period+profit-loss — 9 lulus
- [x] T6.2 Neraca — 8fe4e29 — vitest tests/reports/balance-sheet.test.ts — 4 lulus
- [x] T6.3 Arus Kas — 0ec44d6 — vitest tests/reports/cash-flow.test.ts — 5 lulus
- [x] T6.4 Tutup buku — 7ca4ca2 — vitest tests/reports/fiscal-closing.test.ts + accounting/period — 5 + 3 lulus
- [x] T6.5 Ekspor Excel — e1d4a4d — vitest tests/reports/export-xlsx.test.ts — 5 lulus
- [x] T6.6 Ekspor PDF — c04dcec — vitest tests/reports/export-pdf.test.ts — 2 lulus
- [x] T6.7 IPC T6 — fcdcdac — vitest tests/reports/journal-query + ipc — 8 lulus
- [x] T6.8 UI Laporan — 76aff51 — vitest tests/renderer/report-format.test.ts + app-shell — 5 lulus
- [x] Gate T6 — vitest tests/reports 38 tes lulus, typecheck bersih

## T7 Dashboard
- [x] T7.1 DashboardService — 05cf4c5 — vitest tests/dashboard + tests/perf (10.000 jurnal < 500 ms, migrasi 004) — lulus
- [x] T7.2 UI Dashboard — a641691 — vitest tests/renderer (12 berkas, 35 tes) termasuk dashboard-copy, dashboard-page, app-shell — lulus
- [x] T7.3 Navigasi + guard istilah — bde6c76 — vitest tests/renderer/shortcuts + tests/copy + dashboard-page + app-shell — 11 lulus
- [x] Gate T7 — vitest dashboard+perf+copy 8 lulus (10.000 jurnal < 500 ms), typecheck bersih

## T8 Keamanan, Backup, Rilis
- [x] T8.1 BackupService.create — b0f96ca — vitest tests/backup/backup.test.ts — 5 lulus
- [x] T8.2 Verifikasi + pemulihan — 1ae8a1c — vitest tests/backup/restore.test.ts — 8 lulus
- [x] T8.3 Cadangan otomatis — b3df8ce — vitest tests/backup (auto-backup, ipc) + renderer + ipc + copy — 66 lulus; retensi 30, nama kerabat_backup_*.db sesuai BACKUP_AND_RECOVERY
- [x] T8.4 Kunci aplikasi — b6f51b4 — vitest tests/auth (12 lulus) + renderer+copy+ipc; bcryptjs faktor 12 menggantikan scrypt sesuai SECURITY.md
- [x] T8.5 Uji crash — e264197 — vitest tests/reliability/crash.test.ts — 1 lulus
- [x] T8.6 Installer — 7cf8a5d — npm run pack OK (exe + prebuild N-API better-sqlite3 ada di win-unpacked)
- [x] T8.7 Smoke E2E + checklist — 9e6f3a8 — npx playwright test tests/e2e lulus (jendela siap 1,9 s); npm run build:win menghasilkan dist/Kerabat Finance Setup 1.0.0.exe (141 MB); checklist manual di docs/RELEASE_CHECKLIST.md menunggu pengguna
- [x] Gate T8 — vitest backup+auth+reliability 32 lulus, typecheck bersih; regresi penuh 63 berkas 245 tes lulus
