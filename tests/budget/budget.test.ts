import { describe, expect, it } from 'vitest';
import { BudgetService } from '@main/services/budget.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const svc = new BudgetService(db); const post = makePoster(db, ctx, acc);
  svc.set(ctx, { accountId: acc['6301'], periodKey: '2026-01', amount: 2_000_000 });
  const spend = (date: string, amount: number) => post(date, [['6301', amount, 0], ['1102', 0, amount]]);
  const row = () => svc.getBudgetVsActual(ctx, '2026-01')[0];
  return { db, ctx, acc, svc, spend, row };
}

describe('BudgetService', () => {
  it('realisasi 1.350.000 dari 2.000.000: 68% aman, sisa 650.000', () => {
    const { spend, row } = setup(); spend('2026-01-10', 1_350_000);
    expect(row()).toMatchObject({ budget: 2_000_000, actual: 1_350_000, remaining: 650_000, percent: 68, level: 'OK' });
  });
  it('ambang 80%, 100%, dan lebih', () => {
    const a = setup(); a.spend('2026-01-10', 1_600_000); expect(a.row()).toMatchObject({ percent: 80, level: 'WARN' });
    const b = setup(); b.spend('2026-01-10', 1_999_999); expect(b.row().level).toBe('WARN');
    const c = setup(); c.spend('2026-01-10', 2_000_000); expect(c.row()).toMatchObject({ percent: 100, level: 'OVER', remaining: 0 });
    const d = setup(); d.spend('2026-01-10', 2_100_000); expect(d.row()).toMatchObject({ percent: 105, level: 'OVER', remaining: 0 });
  });
  it('realisasi bulan lain tidak masuk periode', () => {
    const { spend, row } = setup(); spend('2026-02-05', 900_000);
    expect(row().actual).toBe(0);
  });
  it('set dua kali menimpa nilai; anggaran tahunan menjumlah Jan–Des', () => {
    const { ctx, acc, svc, spend } = setup();
    svc.set(ctx, { accountId: acc['6301'], periodKey: '2026-01', amount: 3_000_000 });
    expect(svc.getBudgetVsActual(ctx, '2026-01')[0].budget).toBe(3_000_000);
    svc.set(ctx, { accountId: acc['6301'], periodKey: '2026', amount: 12_000_000 });
    spend('2026-01-10', 1_000_000); spend('2026-06-10', 500_000);
    expect(svc.getBudgetVsActual(ctx, '2026')[0]).toMatchObject({ actual: 1_500_000, budget: 12_000_000 });
  });
  it('akun non-beban ditolak; remove menghapus baris', () => {
    const { ctx, acc, svc } = setup();
    expectCode(() => svc.set(ctx, { accountId: acc['4101'], periodKey: '2026-01', amount: 1 }), 'VALIDATION_ERROR');
    svc.remove(ctx, acc['6301'], '2026-01');
    expect(svc.getBudgetVsActual(ctx, '2026-01')).toHaveLength(0);
  });
});
