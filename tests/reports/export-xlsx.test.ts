import ExcelJS from 'exceljs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { agingToTable, balanceSheetToTable, ledgerToTable, profitLossToTable } from '@main/services/export/report-tables';
import { toXlsx } from '@main/services/export/xlsx.exporter';
import type { ProfitLoss } from '@main/services/reporting/profit-loss.service';
import type { BalanceSheet } from '@main/services/reporting/balance-sheet.service';
import type { AgingReport } from '@main/services/billing/aging.service';
import type { LedgerResult } from '@main/services/accounting/ledger.service';
import type { BusinessHeader } from '@shared/types';

const H: BusinessHeader = { name: 'Toko Berkah', address: 'Jl. Merdeka 1', phone: '0812-3456', email: 'toko@contoh.id', logoDataUrl: null };
const sec = (lines: [string, string, number][]) => ({ lines: lines.map(([code, name, amount]) => ({ accountId: code, code, name, amount })), total: lines.reduce((a, l) => a + l[2], 0) });
const pl: ProfitLoss = { from: '2026-01-01', to: '2026-01-31',
  revenue: sec([['4101', 'Penjualan', 7_000_000], ['4201', 'Jasa', 3_000_000]]), cogs: sec([['5101', 'HPP', 4_000_000]]), grossProfit: 6_000_000,
  opex: sec([['6301', 'Listrik', 1_500_000], ['6201', 'Sewa', 500_000]]), operatingProfit: 4_000_000,
  otherIncome: sec([['7101', 'Bunga', 100_000]]), otherExpense: sec([['8101', 'Admin bank', 50_000]]), netProfit: 4_050_000 };

async function load(buf: Buffer) { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as never); return wb.worksheets[0]; }
const makeLogo = async () => 'data:image/png;base64,' + (await sharp({ create: { width: 8, height: 8, channels: 3, background: '#0F172A' } }).png().toBuffer()).toString('base64');

describe('toXlsx', () => {
  it('tanpa logo: kop pada A1–A3, judul A4, periode A5, header kolom baris 7, tanpa gambar', async () => {
    const ws = await load(await toXlsx(profitLossToTable(pl, H)));
    expect(ws.getCell('A1').value).toBe('Toko Berkah');
    expect(ws.getCell('A2').value).toBe('Jl. Merdeka 1');
    expect(ws.getCell('A3').value).toBe('0812-3456 · toko@contoh.id');
    expect(String(ws.getCell('A4').value)).toContain('Untung Rugi');
    expect(String(ws.getCell('A5').value)).toContain('2026-01-01');
    expect(ws.getCell('A7').value).toBe('Keterangan');
    expect(ws.getImages()).toHaveLength(0);
  });
  it('dengan logo: gambar tertanam, nama usaha di B1, judul tetap A4', async () => {
    const ws = await load(await toXlsx(profitLossToTable(pl, { ...H, logoDataUrl: await makeLogo() })));
    expect(ws.getImages()).toHaveLength(1);
    expect(ws.getCell('B1').value).toBe('Toko Berkah');
    expect(String(ws.getCell('A4').value)).toContain('Untung Rugi');
  });
  it('angka sebagai number berformat ribuan', async () => {
    const ws = await load(await toXlsx(profitLossToTable(pl, H)));
    let found: ExcelJS.Cell | undefined;
    ws.eachRow((row) => { if (row.getCell(1).value === 'Penjualan') found = row.getCell(2); });
    expect(found!.value).toBe(7_000_000);
    expect(found!.numFmt).toBe('#,##0;[Red]-#,##0');
  });
  it('total ditulis sebagai formula beserta hasilnya', async () => {
    const ws = await load(await toXlsx(profitLossToTable(pl, H)));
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
    const t = balanceSheetToTable(bs, H);
    const val = (label: string) => t.rows.find((r) => r.cells[0] === label)!.cells[1];
    expect(val('Total Aset')).toBe(25_500_000);
    expect(val('Total Liabilitas + Ekuitas')).toBe(25_500_000);
    expect(t.header).toEqual(H);
  });
  it('aging: kolom Pihak, No. Dokumen, Jatuh Tempo, Sisa, Umur (hari)', () => {
    const r: AgingReport = { asOf: '2026-03-15', total: 1_000_000, rows: [{ docId: 'd', number: 'INV-1', partyName: 'CV A', dueDate: '2026-03-10', outstanding: 1_000_000, daysOverdue: 5, bucket: '0-30' }],
      buckets: { BELUM_JATUH_TEMPO: { count: 0, amount: 0 }, '0-30': { count: 1, amount: 1_000_000 }, '31-60': { count: 0, amount: 0 }, '61-90': { count: 0, amount: 0 }, '>90': { count: 0, amount: 0 } } };
    expect(agingToTable(r, 'Tagihan ke Pelanggan', H).columns.map((c) => c.header)).toEqual(['Pihak', 'No. Dokumen', 'Jatuh Tempo', 'Sisa', 'Umur (hari)']);
  });
  it('buku besar memiliki kolom saldo berjalan', () => {
    const l: LedgerResult = { account: { id: 'a', code: '1102', name: 'Kas', normal: 'DEBIT' }, opening: 0, closing: 100,
      rows: [{ journalId: 'j', date: '2026-01-02', journalNumber: 'JRN-1', description: 'x', debit: 100, credit: 0, balance: 100 }] };
    expect(ledgerToTable(l, '2026-01-01', '2026-01-31', H).columns.map((c) => c.header)).toContain('Saldo');
  });
});
