import { describe, expect, it } from 'vitest';
import { TransactionService } from '@main/services/transaction.service';
import { OpeningBalanceService } from '@main/services/opening-balance.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { categoryId, makeCashBank } from '../helpers/fixtures';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const fa = makeCashBank(db, ctx); const svc = new TransactionService(db);
  const jual = svc.create(ctx, { type: 'INCOME', date: '2026-01-05', amount: 4_500_000, description: 'Penjualan grosir', categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.bank, idempotencyKey: 'k-0000001' });
  const listrik = svc.create(ctx, { type: 'EXPENSE', date: '2026-01-06', amount: 750_000, categoryId: categoryId(db, ctx, 'Listrik, air & internet'), financialAccountId: fa.kasToko, idempotencyKey: 'k-0000002' });
  const pindah = svc.create(ctx, { type: 'TRANSFER', date: '2026-01-07', amount: 1_000_000, fromFinancialAccountId: fa.bank, toFinancialAccountId: fa.ewallet, idempotencyKey: 'k-0000003' });
  return { db, ctx, acc, fa, svc, jual, listrik, pindah };
}

describe('TransactionService.reverse', () => {
  it('membalik transaksi: status REVERSED dan dampak akun net nol', () => {
    const { db, ctx, svc, listrik } = setup();
    svc.reverse(ctx, listrik.transactionId, 'Salah catat', '2026-01-08');
    expect(db.prepare('SELECT status FROM transactions WHERE id=?').pluck().get(listrik.transactionId)).toBe('REVERSED');
    const beban = getMovements(db, ctx.businessId, null, '2026-01-31').find((m) => m.code === '6301')!;
    expect(beban.debit - beban.credit).toBe(0);
  });
  it('menolak pembalikan ganda dan saldo awal', () => {
    const { db, ctx, acc, svc, listrik } = setup();
    svc.reverse(ctx, listrik.transactionId, 'x', '2026-01-08');
    expectCode(() => svc.reverse(ctx, listrik.transactionId, 'lagi', '2026-01-09'), 'INVALID_DOCUMENT_STATE');
    const ob = new OpeningBalanceService(db).post(ctx, { date: '2026-01-01', assets: [{ accountId: acc['1102'], amount: 100 }], equity: [{ accountId: acc['3101'], amount: 100 }] });
    expectCode(() => svc.reverse(ctx, ob.transactionId, 'x', '2026-01-09'), 'NOT_REVERSIBLE');
  });
});

describe('TransactionService.list', () => {
  it('mengurutkan terbaru dahulu dengan label rekening (transfer: asal → tujuan)', () => {
    const { ctx, svc } = setup();
    const { rows, total } = svc.list(ctx);
    expect(total).toBe(3);
    expect(rows.map((r) => r.date)).toEqual(['2026-01-07', '2026-01-06', '2026-01-05']);
    expect(rows[0].accountLabel).toBe('BCA → GoPay');
  });
  it('memfilter tipe, rekening, pencarian, status, dan memaginasi', () => {
    const { ctx, fa, svc, listrik } = setup();
    expect(svc.list(ctx, { type: 'INCOME' }).rows).toHaveLength(1);
    expect(svc.list(ctx, { financialAccountId: fa.kasToko }).rows.map((r) => r.type)).toEqual(['EXPENSE']);
    expect(svc.list(ctx, { q: 'grosir' }).rows).toHaveLength(1);
    expect(svc.list(ctx, { limit: 2, offset: 0 })).toMatchObject({ total: 3 });
    expect(svc.list(ctx, { limit: 2, offset: 2 }).rows).toHaveLength(1);
    svc.reverse(ctx, listrik.transactionId, 'x', '2026-01-08');
    expect(svc.list(ctx, { status: 'REVERSED' }).rows).toHaveLength(1);
    expect(svc.list(ctx, { from: '2026-01-06', to: '2026-01-06' }).rows).toHaveLength(1);
  });
});
