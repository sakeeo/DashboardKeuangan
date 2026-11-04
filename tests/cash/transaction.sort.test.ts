import { describe, expect, it } from 'vitest';
import { registerCash } from '@main/ipc/cash.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { createServices } from '@main/services/container';
import { TransactionService } from '@main/services/transaction.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { categoryId, makeCashBank } from '../helpers/fixtures';

function setup() {
  const db = createTestDb(); const { ctx } = makeBusiness(db); const fa = makeCashBank(db, ctx); const svc = new TransactionService(db);
  svc.create(ctx, { type: 'INCOME', date: '2026-01-05', amount: 4_500_000, description: 'Penjualan grosir', categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.bank, idempotencyKey: 'k-0000001' });
  svc.create(ctx, { type: 'EXPENSE', date: '2026-01-06', amount: 750_000, categoryId: categoryId(db, ctx, 'Listrik, air & internet'), financialAccountId: fa.kasToko, idempotencyKey: 'k-0000002' });
  svc.create(ctx, { type: 'TRANSFER', date: '2026-01-07', amount: 1_000_000, fromFinancialAccountId: fa.bank, toFinancialAccountId: fa.ewallet, idempotencyKey: 'k-0000003' });
  return { db, ctx, svc };
}

describe('TransactionService.list sort', () => {
  it('amount desc dan asc', () => {
    const { ctx, svc } = setup();
    expect(svc.list(ctx, { sort: { key: 'amount', dir: 'desc' } }).rows.map((r) => r.amount)).toEqual([4_500_000, 1_000_000, 750_000]);
    expect(svc.list(ctx, { sort: { key: 'amount', dir: 'asc' } }).rows.map((r) => r.amount)).toEqual([750_000, 1_000_000, 4_500_000]);
  });
  it('date asc; bawaan terbaru dahulu', () => {
    const { ctx, svc } = setup();
    expect(svc.list(ctx, { sort: { key: 'date', dir: 'asc' } }).rows.map((r) => r.date)).toEqual(['2026-01-05', '2026-01-06', '2026-01-07']);
    expect(svc.list(ctx).rows.map((r) => r.date)).toEqual(['2026-01-07', '2026-01-06', '2026-01-05']);
  });
  it('kunci di luar daftar putih ditolak IPC', async () => {
    const { db } = setup();
    const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
    const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
    registerCash(createRouter(registrar), createServices(db), db);
    const res = await handlers.get('transaction:list')!({}, { sort: { key: 'status; DROP', dir: 'asc' } });
    expect(res).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
});
