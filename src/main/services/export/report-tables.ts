import type { BusinessHeader } from '@shared/types';
import type { AgingReport } from '../billing/aging.service';
import type { BudgetRow } from '../budget.service';
import type { LedgerResult, TrialBalance } from '../accounting/ledger.service';
import type { BalanceSheet } from '../reporting/balance-sheet.service';
import type { CashFlow } from '../reporting/cash-flow.service';
import type { ProfitLoss } from '../reporting/profit-loss.service';
import type { Section } from '../reporting/types';
import type { ExportTable, TableRow } from './table';

const MONEY2 = [{ header: 'Keterangan', width: 340 }, { header: 'Jumlah', width: 160, money: true }];
const sumExpr = (keys: string[]) => keys.map((k) => `{${k}}`).join('+');

/** Judul seksi + baris akun + baris total (dengan rumus penjumlahan). */
function block(key: string, title: string, totalLabel: string, s: Section): TableRow[] {
  const lines: TableRow[] = s.lines.map((l, i) => ({ key: `${key}_${i}`, cells: [l.name, l.amount], kind: 'line' }));
  const total: TableRow = { key, cells: [totalLabel, s.total], kind: 'total' };
  if (lines.length) total.formula = { col: 1, expr: sumExpr(lines.map((l) => l.key!)) };
  return [{ cells: [title, null], kind: 'section' }, ...lines, total];
}
const calc = (key: string, label: string, value: number, expr: string): TableRow =>
  ({ key, cells: [label, value], kind: 'total', formula: { col: 1, expr } });

export function profitLossToTable(r: ProfitLoss, header: BusinessHeader): ExportTable {
  return {
    title: 'Laporan Untung Rugi', header, periodLabel: `${r.from} s/d ${r.to}`, columns: MONEY2,
    rows: [
      ...block('rev', 'Pendapatan', 'Total Pendapatan', r.revenue),
      ...block('cogs', 'Harga Pokok Penjualan', 'Total Harga Pokok Penjualan', r.cogs),
      calc('gross', 'Laba Kotor', r.grossProfit, '{rev}-{cogs}'),
      ...block('opex', 'Beban Operasional', 'Total Beban Operasional', r.opex),
      calc('op', 'Laba Operasional', r.operatingProfit, '{gross}-{opex}'),
      ...block('oi', 'Pendapatan Lain-lain', 'Total Pendapatan Lain-lain', r.otherIncome),
      ...block('oe', 'Beban Lain-lain', 'Total Beban Lain-lain', r.otherExpense),
      calc('net', 'Laba Bersih', r.netProfit, '{op}+{oi}-{oe}')
    ]
  };
}

export function balanceSheetToTable(r: BalanceSheet, header: BusinessHeader): ExportTable {
  return {
    title: 'Posisi Keuangan (Neraca)', header, periodLabel: `Per ${r.asOf}`, columns: MONEY2,
    rows: [
      ...block('ca', 'Aset Lancar', 'Total Aset Lancar', r.currentAssets),
      ...block('fa', 'Aset Tetap', 'Total Aset Tetap', r.fixedAssets),
      calc('ta', 'Total Aset', r.totalAssets, '{ca}+{fa}'),
      ...block('cl', 'Liabilitas Jangka Pendek', 'Total Liabilitas Jangka Pendek', r.currentLiabilities),
      ...block('ll', 'Liabilitas Jangka Panjang', 'Total Liabilitas Jangka Panjang', r.longTermLiabilities),
      calc('tl', 'Total Liabilitas', r.totalLiabilities, '{cl}+{ll}'),
      ...block('eq', 'Ekuitas', 'Total Ekuitas', r.equity),
      calc('tle', 'Total Liabilitas + Ekuitas', r.totalLiabilities + r.totalEquity, '{tl}+{eq}')
    ]
  };
}

export function cashFlowToTable(r: CashFlow, header: BusinessHeader): ExportTable {
  const grp = (key: string, title: string, totalLabel: string, g: CashFlow['operating']) =>
    block(key, title, totalLabel, { lines: g.lines.map((l, i) => ({ accountId: String(i), code: '', name: l.label, amount: l.amount })), total: g.total });
  return {
    title: 'Arus Uang', header, periodLabel: `${r.from} s/d ${r.to}`, columns: MONEY2,
    rows: [
      { key: 'oc', cells: ['Saldo kas awal', r.openingCash], kind: 'total' },
      ...grp('op', 'Dari kegiatan usaha', 'Arus kas dari kegiatan usaha', r.operating),
      ...grp('inv', 'Dari pembelian/penjualan aset', 'Arus kas dari aset', r.investing),
      ...grp('fin', 'Dari modal dan pinjaman', 'Arus kas dari modal dan pinjaman', r.financing),
      calc('net', 'Kenaikan (penurunan) kas', r.netChange, '{op}+{inv}+{fin}'),
      calc('cc', 'Saldo kas akhir', r.closingCash, '{oc}+{net}')
    ]
  };
}

export function agingToTable(r: AgingReport, title: string, header: BusinessHeader): ExportTable {
  const rows: TableRow[] = r.rows.map((x, i) => ({ key: `a${i}`, cells: [x.partyName, x.number, x.dueDate, x.outstanding, x.daysOverdue], kind: 'line' }));
  const total: TableRow = { cells: ['Total', null, null, r.total, null], kind: 'total' };
  if (rows.length) total.formula = { col: 3, expr: `SUM({a0}:{a${rows.length - 1}})` };
  return {
    title, header, periodLabel: `Per ${r.asOf}`,
    columns: [{ header: 'Pihak', width: 170 }, { header: 'No. Dokumen', width: 110 }, { header: 'Jatuh Tempo', width: 90 }, { header: 'Sisa', width: 110, money: true }, { header: 'Umur (hari)', width: 60 }],
    rows: [...rows, total]
  };
}

export function budgetToTable(rows: BudgetRow[], periodKey: string, header: BusinessHeader): ExportTable {
  return {
    title: 'Anggaran vs Realisasi', header, periodLabel: `Periode ${periodKey}`,
    columns: [{ header: 'Biaya', width: 200 }, { header: 'Anggaran', width: 110, money: true }, { header: 'Terpakai', width: 110, money: true }, { header: 'Sisa', width: 110, money: true }, { header: '%', width: 50 }],
    rows: rows.map((b) => ({ cells: [b.name, b.budget, b.actual, b.remaining, b.percent], kind: 'line' as const }))
  };
}

export function trialBalanceToTable(r: TrialBalance, header: BusinessHeader): ExportTable {
  const lines: TableRow[] = r.rows.map((x, i) => ({ key: `t${i}`, cells: [x.code, x.name, x.debitBalance, x.creditBalance], kind: 'line' }));
  const total: TableRow = { cells: ['', 'Total', r.totalDebit, r.totalCredit], kind: 'total' };
  return {
    title: 'Neraca Saldo', header, periodLabel: `Per ${r.asOf}`,
    columns: [{ header: 'Kode', width: 60 }, { header: 'Akun', width: 260 }, { header: 'Debit', width: 120, money: true }, { header: 'Kredit', width: 120, money: true }],
    rows: [...lines, total]
  };
}

export function ledgerToTable(r: LedgerResult, from: string, to: string, header: BusinessHeader): ExportTable {
  return {
    title: `Buku Besar ${r.account.code} ${r.account.name}`, header, periodLabel: `${from} s/d ${to}`,
    columns: [{ header: 'Tanggal', width: 70 }, { header: 'No. Jurnal', width: 100 }, { header: 'Keterangan', width: 190 }, { header: 'Debit', width: 90, money: true }, { header: 'Kredit', width: 90, money: true }, { header: 'Saldo', width: 100, money: true }],
    rows: [
      { cells: ['', '', 'Saldo awal', null, null, r.opening], kind: 'total' },
      ...r.rows.map((x) => ({ cells: [x.date, x.journalNumber, x.description, x.debit, x.credit, x.balance], kind: 'line' as const })),
      { cells: ['', '', 'Saldo akhir', null, null, r.closing], kind: 'total' }
    ]
  };
}
