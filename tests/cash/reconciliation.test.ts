import { describe, expect, it } from 'vitest';
import { ReconciliationService } from '@main/services/reconciliation.service';
import { TransactionService } from '@main/services/transaction.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { categoryId, makeCashBank } from '../helpers/fixtures';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx } = makeBusiness(db); const fa = makeCashBank(db, ctx);
  const tx = new TransactionService(db); const svc = new ReconciliationService(db);
  tx.create(ctx, { type: 'INCOME', date: '2026-01-05', amount: 4_500_000, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.bank, idempotencyKey: 'rec-key-0001' });
  tx.create(ctx, { type: 'EXPENSE', date: '2026-01-06', amount: 750_000, categoryId: categoryId(db, ctx, 'Listrik, air & internet'), financialAccountId: fa.bank, idempotencyKey: 'rec-key-0002' });
  tx.create(ctx, { type: 'EXPENSE', date: '2026-01-07', amount: 100_000, categoryId: categoryId(db, ctx, 'Promosi'), financialAccountId: fa.kasToko, idempotencyKey: 'rec-key-0003' });
  return { db, ctx, fa, svc };
}

describe('ReconciliationService', () => {
  it('getStatement memuat baris rekening dan cleared awalnya false', () => {
    const { ctx, fa, svc } = setup();
    const rows = svc.getStatement(ctx, fa.bank, '2026-01-01', '2026-01-31');
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.cleared === false)).toBe(true);
    expect(rows.map((r) => [r.debit, r.credit])).toEqual([[4_500_000, 0], [0, 750_000]]);
  });
  it('mark idempoten, summary menghitung selisih terhadap saldo rekening koran', () => {
    const { ctx, fa, svc } = setup();
    const [first] = svc.getStatement(ctx, fa.bank, '2026-01-01', '2026-01-31');
    svc.mark(ctx, fa.bank, [first.lineId]); svc.mark(ctx, fa.bank, [first.lineId]);
    expect(svc.getStatement(ctx, fa.bank, '2026-01-01', '2026-01-31')[0].cleared).toBe(true);
    expect(svc.summary(ctx, fa.bank, 4_500_000, '2026-01-31')).toEqual({ bookBalance: 3_750_000, clearedBalance: 4_500_000, difference: 0 });
  });
  it('mark baris milik rekening lain ditolak', () => {
    const { ctx, fa, svc } = setup();
    const [kas] = svc.getStatement(ctx, fa.kasToko, '2026-01-01', '2026-01-31');
    expectCode(() => svc.mark(ctx, fa.bank, [kas.lineId]), 'VALIDATION_ERROR');
  });
  it('unmark mengembalikan cleared=false', () => {
    const { ctx, fa, svc } = setup();
    const [first] = svc.getStatement(ctx, fa.bank, '2026-01-01', '2026-01-31');
    svc.mark(ctx, fa.bank, [first.lineId]); svc.unmark(ctx, fa.bank, [first.lineId]);
    expect(svc.getStatement(ctx, fa.bank, '2026-01-01', '2026-01-31')[0].cleared).toBe(false);
  });
});
