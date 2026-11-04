import { describe, expect, it } from 'vitest';
import { createServices } from '@main/services/container';
import { createTestDb, makeBusiness } from '../helpers/db';
import { categoryId, makeCashBank } from '../helpers/fixtures';

const TODAY = '2026-11-04';
function setup() {
  const db = createTestDb(); const { ctx } = makeBusiness(db); const fa = makeCashBank(db, ctx); const s = createServices(db);
  let k = 0; const key = () => `dash-key-${String(++k).padStart(4, '0')}`;
  const income = (date: string, amount: number, to = fa.bank) => s.transactions.create(ctx, { type: 'INCOME', date, amount, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: to, idempotencyKey: key() });
  const expense = (date: string, amount: number, cat: string, from = fa.kasToko) => s.transactions.create(ctx, { type: 'EXPENSE', date, amount, categoryId: categoryId(db, ctx, cat), financialAccountId: from, idempotencyKey: key() });
  income('2026-10-05', 3_000_000); expense('2026-10-06', 1_000_000, 'Belanja stok barang');
  income('2026-11-04', 4_500_000);
  expense('2026-11-03', 750_000, 'Listrik, air & internet'); expense('2026-11-01', 320_000, 'Pengeluaran lainnya');
  return { db, ctx, fa, s };
}

describe('DashboardService.getSummary', () => {
  it('bulan ini: masuk, keluar, untung, margin, dan perubahan vs bulan lalu', () => {
    const { ctx, s } = setup(); const r = s.dashboard.getSummary(ctx, 'bulan', TODAY);
    expect(r.range).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(r).toMatchObject({ income: 4_500_000, expense: 1_070_000, profit: 3_430_000, marginPct: 76, deltaPct: 72 });
  });
  it('hari ini hanya memuat transaksi hari ini', () => {
    const { ctx, s } = setup(); const r = s.dashboard.getSummary(ctx, 'hari', TODAY);
    expect(r).toMatchObject({ income: 4_500_000, expense: 0, profit: 4_500_000, marginPct: 100, deltaPct: null });
  });
  it('kas total = jumlah saldo rekening dari jurnal', () => {
    const { ctx, s } = setup(); const r = s.dashboard.getSummary(ctx, 'bulan', TODAY);
    expect(r.cash.total).toBe(3_000_000 + 4_500_000 - 1_000_000 - 750_000 - 320_000);
    expect(r.cash.accounts.map((a) => a.name)).toEqual(expect.arrayContaining(['Kas Toko', 'BCA', 'GoPay']));
  });
  it('grafik bulan ini: satu titik per hari, angka harian sesuai transaksi', () => {
    const { ctx, s } = setup(); const t = s.dashboard.getSummary(ctx, 'bulan', TODAY).series;
    expect(t).toHaveLength(30);
    expect(t[0].key).toBe('2026-11-01'); expect(t[2].expense).toBe(750_000); expect(t[3].income).toBe(4_500_000);
    expect(t.find((x) => x.key === '2026-11-04')!.income).toBe(4_500_000);
  });
  it('grafik tahun ini: 12 bulan, bulan kosong bernilai 0', () => {
    const { ctx, s } = setup(); const t = s.dashboard.getSummary(ctx, 'tahun', TODAY).series;
    expect(t.map((x) => x.label)).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']);
    expect(t[9]).toMatchObject({ income: 3_000_000, expense: 1_000_000 }); expect(t[10].income).toBe(4_500_000); expect(t[0].income).toBe(0);
  });
  it('grafik hari ini: 7 hari terakhir berakhir hari ini', () => {
    const { ctx, s } = setup(); const t = s.dashboard.getSummary(ctx, 'hari', TODAY).series;
    expect(t.map((x) => x.key)).toEqual(['2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04']);
  });
  it('transaksi terbaru: 5 baris POSTED, yang dibatalkan tidak ikut dan angka kembali net nol', () => {
    const { db, ctx, fa, s } = setup();
    const r1 = s.transactions.create(ctx, { type: 'INCOME', date: '2026-11-04', amount: 100_000, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'dash-extra-01' });
    s.transactions.reverse(ctx, r1.transactionId, 'salah', '2026-11-04');
    const r = s.dashboard.getSummary(ctx, 'bulan', TODAY);
    expect(r.recent).toHaveLength(5);
    expect(r.recent.every((x) => x.status === 'POSTED')).toBe(true);
    expect(r.income).toBe(4_500_000);
  });
  it('perhatian, piutang/utang, dan peringatan anggaran', () => {
    const { db, ctx, s } = setup();
    const pel = s.parties.create(ctx, { name: 'CV Sejahtera', partyType: 'CUSTOMER' });
    const pem = s.parties.create(ctx, { name: 'PT Sumber', partyType: 'VENDOR' });
    const rev = s.accounts.getByCode(ctx, '4101').id; const beban = s.accounts.getByCode(ctx, '5101').id;
    s.invoices.create(ctx, { partyId: pel.id, date: '2026-10-01', dueDate: '2026-10-30', lines: [{ revenueAccountId: rev, itemName: 'Barang', quantity: 1, unitPrice: 2_800_000 }] }, '2026-10-01');
    s.bills.create(ctx, { partyId: pem.id, date: '2026-11-01', dueDate: '2026-11-07', lines: [{ accountId: beban, itemName: 'Stok', quantity: 1, unitPrice: 5_200_000 }] }, '2026-11-01');
    s.budget.set(ctx, { accountId: s.accounts.getByCode(ctx, '6301').id, periodKey: '2026-11', amount: 800_000 });
    const r = s.dashboard.getSummary(ctx, 'bulan', TODAY);
    expect(r.attention.map((a) => a.kind)).toEqual(['INVOICE_OVERDUE', 'BILL_DUE_SOON']);
    expect(r.receivables).toEqual({ outstanding: 2_800_000, overdueCount: 1 });
    expect(r.payables).toEqual({ outstanding: 5_200_000, overdueCount: 0 });
    expect(r.budgetAlerts[0]).toMatchObject({ code: '6301', level: 'WARN' });
    void db;
  });
});
