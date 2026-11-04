import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { agingToTable, balanceSheetToTable, ledgerToTable, profitLossToTable } from '@main/services/export/report-tables';
import { toXlsx } from '@main/services/export/xlsx.exporter';
import type { ProfitLoss } from '@main/services/reporting/profit-loss.service';
import type { BalanceSheet } from '@main/services/reporting/balance-sheet.service';
import type { AgingReport } from '@main/services/billing/aging.service';
import type { LedgerResult } from '@main/services/accounting/ledger.service';

const sec = (lines: [string, string, number][]) => ({ lines: lines.map(([code, name, amount]) => ({ accountId: code, code, name, amount })), total: lines.reduce((a, l) => a + l[2], 0) });
const pl: ProfitLoss = { from: '2026-01-01', to: '2026-01-31',
  revenue: sec([['4101', 'Penjualan', 7_000_000], ['4201', 'Jasa', 3_000_000]]), cogs: sec([['5101', 'HPP', 4_000_000]]), grossProfit: 6_000_000,
  opex: sec([['6301', 'Listrik', 1_500_000], ['6201', 'Sewa', 500_000]]), operatingProfit: 4_000_000,
  otherIncome: sec([['7101', 'Bunga', 100_000]]), otherExpense: sec([['8101', 'Admin bank', 50_000]]), netProfit: 4_050_000 };

async function load(buf: Buffer) { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as never); return wb.worksheets[0]; }

describe('toXlsx', () => {
  it('menulis judul, nama usaha, periode, dan angka sebagai number berformat ribuan', async () => {
    const ws = await load(await toXlsx(profitLossToTable(pl, 'Toko Berkah')));
    expect(ws.getCell('A1').value).toBe('Toko Berkah');
    expect(String(ws.getCell('A3').value)).toContain('2026-01-01');
    let found: ExcelJS.Cell | undefined;
    ws.eachRow((row) => { if (row.getCell(1).value === 'Penjualan') found = row.getCell(2); });
    expect(found!.value).toBe(7_000_000);
    expect(found!.numFmt).toBe('#,##0;[Red]-#,##0');
  });
  it('total ditulis sebagai formula beserta hasilnya', async () => {
    const ws = await load(await toXlsx(profitLossToTable(pl, 'Toko Berkah')));
    let net: ExcelJS.CellValue | undefined;
    ws.eachRow((row) => { if (row.getCell(1).value === 'Laba Bersih') net = row.getCell(2).value; });
    expect(net).toMatchObject({ result: 4_050_000 });
    expect((net as { formula: string }).formula).toMatch(/^[A-Z]+\d+[-+]/);
  });
});

describe('adaptor laporan', () => {
  it('neraca: Total Aset = Total Liabilitas + Ekuitas bila seimbang', () => {
    const bs: BalanceSheet = { asOf: '2026-01-31', currentAssets: sec([['1102', 'Kas', 14_500_000]]), fixedAssets: sec([['1501', 'Peralatan', 11_000_000]]), totalAssets: 25_500_000,
      currentLiabilities: sec([['2101', 'Utang Usaha', 2_000_000]]), longTermLiabilities: sec([]), totalLiabilities: 2_000_000,
      equity: sec([['3101', 'Modal', 23_500_000]]), totalEquity: 23_500_000, balanced: true };
    const t = balanceSheetToTable(bs, 'Toko');
    const val = (label: string) => t.rows.find((r) => r.cells[0] === label)!.cells[1];
    expect(val('Total Aset')).toBe(25_500_000);
    expect(val('Total Liabilitas + Ekuitas')).toBe(25_500_000);
  });
  it('aging: kolom Pihak, No. Dokumen, Jatuh Tempo, Sisa, Umur (hari)', () => {
    const r: AgingReport = { asOf: '2026-03-15', total: 1_000_000, rows: [{ docId: 'd', number: 'INV-1', partyName: 'CV A', dueDate: '2026-03-10', outstanding: 1_000_000, daysOverdue: 5, bucket: '0-30' }],
      buckets: { BELUM_JATUH_TEMPO: { count: 0, amount: 0 }, '0-30': { count: 1, amount: 1_000_000 }, '31-60': { count: 0, amount: 0 }, '61-90': { count: 0, amount: 0 }, '>90': { count: 0, amount: 0 } } };
    expect(agingToTable(r, 'Tagihan ke Pelanggan', 'Toko').columns.map((c) => c.header)).toEqual(['Pihak', 'No. Dokumen', 'Jatuh Tempo', 'Sisa', 'Umur (hari)']);
  });
  it('buku besar memiliki kolom saldo berjalan', () => {
    const l: LedgerResult = { account: { id: 'a', code: '1102', name: 'Kas', normal: 'DEBIT' }, opening: 0, closing: 100,
      rows: [{ journalId: 'j', date: '2026-01-02', journalNumber: 'JRN-1', description: 'x', debit: 100, credit: 0, balance: 100 }] };
    expect(ledgerToTable(l, '2026-01-01', '2026-01-31', 'Toko').columns.map((c) => c.header)).toContain('Saldo');
  });
});
