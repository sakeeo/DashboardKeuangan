import type Database from 'better-sqlite3';
import type { IsoDate } from '@shared/types';
import type { Services } from './container';

const SALES_DAYS = 165;

function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** Pembangkit angka acak deterministik agar data contoh selalu sama. */
function rng(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

/**
 * Mengisi aplikasi kosong dengan data contoh lengkap (6 bulan) untuk presentasi.
 * Hanya boleh dijalankan sebelum usaha disiapkan; `today` dikirim dari lapisan IPC (service tidak membaca jam).
 */
export class SampleDataService {
  constructor(private readonly db: Database.Database, private readonly s: Services) {}

  load(today: IsoDate): { businessName: string; transactions: number } {
    const s = this.s;
    const ctx = s.business.setup({ name: 'Toko Berkah Sejahtera', businessType: 'RETAIL', address: 'Jl. Merdeka No. 12, Bandung', phone: '0812-3456-7890', fiscalYearStart: 1 });
    s.business.updateProfile(ctx, { email: 'halo@tokoberkah.id' });

    const acc = (code: string) => this.db.prepare('SELECT id FROM accounts WHERE business_id = ? AND code = ?').pluck().get(ctx.businessId, code) as string;
    const kasToko = s.financial.create(ctx, { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' });
    const kasKecil = s.financial.create(ctx, { name: 'Kas Kecil', kind: 'CASH', existingAccountCode: '1101' });
    const bca = s.financial.create(ctx, { name: 'BCA', kind: 'BANK', bankName: 'BCA', existingAccountCode: '1201' });
    const gopay = s.financial.create(ctx, { name: 'GoPay', kind: 'EWALLET', existingAccountCode: '1203' });
    const incCat = s.transactions.listCategories(ctx, 'INCOME'); const expCat = s.transactions.listCategories(ctx, 'EXPENSE');
    const cat = (list: typeof incCat, name: string) => list.find((c) => c.name === name)!.id;

    const start = addDays(today, -SALES_DAYS);
    s.opening.post(ctx, {
      date: start,
      assets: [{ accountId: kasToko.accountId, amount: 12_000_000 }, { accountId: kasKecil.accountId, amount: 1_000_000 }, { accountId: bca.accountId, amount: 35_000_000 }, { accountId: gopay.accountId, amount: 2_000_000 }],
      liabilities: [{ accountId: acc('2101'), amount: 5_000_000 }],
      equity: [{ accountId: acc('3101'), amount: 45_000_000 }]
    });

    let n = 0; const key = () => `sample-${String(++n).padStart(6, '0')}`;
    const rand = rng(20260101);
    const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
    const round = (v: number, step = 5_000) => Math.round(v / step) * step;
    const income = (date: IsoDate, amount: number, category: string, to: { id: string }, description: string) =>
      s.transactions.create(ctx, { type: 'INCOME', date, amount, description, categoryId: cat(incCat, category), financialAccountId: to.id, idempotencyKey: key() });
    const expense = (date: IsoDate, amount: number, category: string, from: { id: string }, description: string) =>
      s.transactions.create(ctx, { type: 'EXPENSE', date, amount, description, categoryId: cat(expCat, category), financialAccountId: from.id, idempotencyKey: key() });

    const SALES = ['Penjualan harian', 'Penjualan grosir', 'Pesanan pelanggan', 'Penjualan online'];
    const STOCK = ['Belanja stok sembako', 'Belanja stok minuman', 'Belanja stok snack', 'Belanja stok kebutuhan rumah'];
    const wallets = [kasToko, kasToko, bca, gopay];
    let reversedTarget: string | null = null;

    for (let i = 0; i <= SALES_DAYS; i++) {
      const date = addDays(start, i); const day = Number(date.slice(8));
      if (i > 0 && rand() < 0.75) { const t = income(date, round(200_000 + rand() * 1_300_000), 'Penjualan barang', pick(wallets), pick(SALES)); void t; }
      if (i > 0 && rand() < 0.3) income(date, round(150_000 + rand() * 450_000), 'Jasa / layanan', pick([kasToko, gopay]), 'Jasa pengantaran dan perakitan');
      if (i > 0 && i % 3 === 0) expense(date, round(600_000 + rand() * 1_500_000), 'Belanja stok barang', bca, pick(STOCK));
      if (day === 1 && i > 0) expense(date, 3_500_000, 'Sewa tempat', bca, 'Sewa toko bulanan');
      if (day === 10) expense(date, round(780_000 + rand() * 200_000, 1_000), 'Listrik, air & internet', kasToko, 'Listrik, air, dan internet');
      if (day === 15) expense(date, round(300_000 + rand() * 300_000), 'Promosi', gopay, 'Iklan media sosial');
      if (day === 25) expense(date, 6_000_000, 'Gaji karyawan', bca, 'Gaji 2 karyawan');
      if (day === 28) expense(date, 15_000, 'Biaya admin bank', bca, 'Biaya admin bulanan');
      if (day === 20 && i > 0) s.equity.withdrawDrawings(ctx, { date, amount: 1_500_000, financialAccountId: kasToko.id, description: 'Pengambilan pribadi pemilik', idempotencyKey: key() });
      if (i > 0 && i % 7 === 0) s.transactions.create(ctx, { type: 'TRANSFER', date, amount: 2_000_000, description: 'Setor kas toko ke bank', fromFinancialAccountId: kasToko.id, toFinancialAccountId: bca.id, idempotencyKey: key() });
      if (i === 3) s.equity.injectCapital(ctx, { date, amount: 10_000_000, financialAccountId: bca.id, description: 'Tambahan modal dari pemilik', idempotencyKey: key() });
      if (i === SALES_DAYS - 12) reversedTarget = expense(date, 450_000, 'Pengeluaran lainnya', kasKecil, 'Belanja perlengkapan (salah catat)').transactionId;
    }
    if (reversedTarget) s.transactions.reverse(ctx, reversedTarget, 'Salah catat jumlah', addDays(today, -10));

    // Pelanggan dan pemasok
    const cust = ['CV Sejahtera Abadi', 'Bu Ani Catering', 'Warung Pak Budi', 'PT Maju Bersama'].map((name) => s.parties.create(ctx, { name, partyType: 'CUSTOMER' }));
    const vend = ['Toko Grosir Makmur', 'CV Sumber Rejeki', 'UD Kemasan Jaya'].map((name) => s.parties.create(ctx, { name, partyType: 'VENDOR' }));
    const inv = (p: { id: string }, ago: number, due: number, item: string, qty: number, price: number) =>
      s.invoices.create(ctx, { partyId: p.id, date: addDays(today, -ago), dueDate: addDays(today, due), lines: [{ revenueAccountId: acc('4101'), itemName: item, quantity: qty, unitPrice: price }] }, today);
    const bill = (p: { id: string }, ago: number, due: number, item: string, qty: number, price: number, account = '5101') =>
      s.bills.create(ctx, { partyId: p.id, date: addDays(today, -ago), dueDate: addDays(today, due), lines: [{ accountId: acc(account), itemName: item, quantity: qty, unitPrice: price }] }, today);
    const pay = (type: 'INVOICE' | 'BILL', id: string, ago: number, amount: number) =>
      s.settlements.pay(ctx, { documentType: type, documentId: id, date: addDays(today, -ago), financialAccountId: bca.id, amount }, today);

    const i1 = inv(cust[0], 60, -30, 'Pesanan besar bulanan', 4, 1_450_000); pay('INVOICE', i1.invoiceId, 35, i1.total);
    const i2 = inv(cust[1], 40, -10, 'Katering acara kantor', 1, 3_200_000); pay('INVOICE', i2.invoiceId, 5, 1_200_000);
    inv(cust[2], 33, -3, 'Pesanan sembako warung', 6, 380_000);
    inv(cust[3], 12, -5, 'Pengadaan barang kantor', 3, 1_100_000);
    inv(cust[0], 6, 14, 'Pesanan lanjutan', 2, 1_750_000);
    inv(cust[1], 2, 21, 'Katering akhir pekan', 1, 2_400_000);
    const b1 = bill(vend[0], 50, -20, 'Stok sembako', 10, 420_000); pay('BILL', b1.billId, 25, b1.total);
    bill(vend[1], 28, -2, 'Stok minuman', 8, 310_000);
    bill(vend[2], 8, 3, 'Kemasan dan plastik', 20, 45_000);
    bill(vend[0], 3, 18, 'Stok snack', 12, 150_000);

    // Aset tetap dan anggaran
    const assetAcc = acc('1501'); const sug = s.assets.suggestAccounts(ctx, assetAcc);
    for (const [name, cost, life, ago] of [['Etalase kaca', 6_000_000, 24, 150], ['Mesin kasir', 4_500_000, 36, 140], ['Rak display', 3_000_000, 24, 100], ['Laptop toko', 8_000_000, 36, 60]] as const) {
      s.assets.register(ctx, { name, assetAccountId: assetAcc, depreciationAccountId: sug.depreciationAccountId!, expenseAccountId: sug.expenseAccountId!, acquisitionDate: addDays(today, -ago), cost, residual: 0, usefulLifeMonths: life });
    }
    s.assets.runDepreciationUpTo(ctx, today.slice(0, 7));
    const period = today.slice(0, 7);
    s.budget.set(ctx, { accountId: acc('6301'), periodKey: period, amount: 1_000_000 });
    s.budget.set(ctx, { accountId: acc('6401'), periodKey: period, amount: 600_000 });
    s.budget.set(ctx, { accountId: acc('5101'), periodKey: period, amount: 9_000_000 });
    s.budget.set(ctx, { accountId: acc('6201'), periodKey: period, amount: 3_500_000 });

    s.business.completeSetup(ctx);
    return { businessName: 'Toko Berkah Sejahtera', transactions: n };
  }
}
