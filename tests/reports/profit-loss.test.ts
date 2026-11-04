import { describe, expect, it } from 'vitest';
import { ProfitLossService } from '@main/services/reporting/profit-loss.service';
import { ReversalService } from '@main/services/accounting/reversal.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
  post('2026-01-02', [['1201', 20_000_000, 0], ['3101', 0, 20_000_000]]);   // modal (bukan pendapatan)
  post('2026-01-05', [['1102', 7_000_000, 0], ['4101', 0, 7_000_000]]);
  post('2026-01-06', [['1301', 3_000_000, 0], ['4201', 0, 3_000_000]]);
  post('2026-01-07', [['5101', 4_000_000, 0], ['1201', 0, 4_000_000]]);
  post('2026-01-08', [['6301', 1_500_000, 0], ['1102', 0, 1_500_000]]);
  post('2026-01-09', [['6201', 500_000, 0], ['1102', 0, 500_000]]);
  post('2026-01-10', [['1201', 100_000, 0], ['7101', 0, 100_000]]);
  post('2026-01-11', [['8101', 50_000, 0], ['1201', 0, 50_000]]);
  post('2026-01-12', [['3201', 700_000, 0], ['1102', 0, 700_000]]);          // prive (bukan beban)
  return { db, ctx, acc, post, svc: new ProfitLossService(db) };
}

describe('ProfitLossService', () => {
  it('menghitung laba kotor, operasional, dan bersih sesuai rumus', () => {
    const { ctx, svc } = setup();
    const r = svc.getProfitAndLoss(ctx, '2026-01-01', '2026-01-31');
    expect(r.revenue.total).toBe(10_000_000);
    expect(r.cogs.total).toBe(4_000_000);
    expect(r.grossProfit).toBe(6_000_000);
    expect(r.opex.total).toBe(2_000_000);
    expect(r.operatingProfit).toBe(4_000_000);
    expect(r.otherIncome.total).toBe(100_000);
    expect(r.otherExpense.total).toBe(50_000);
    expect(r.netProfit).toBe(4_050_000);
  });
  it('prive dan modal tidak muncul di laporan', () => {
    const { ctx, svc } = setup();
    const r = svc.getProfitAndLoss(ctx, '2026-01-01', '2026-01-31');
    const codes = [...r.revenue.lines, ...r.cogs.lines, ...r.opex.lines, ...r.otherIncome.lines, ...r.otherExpense.lines].map((l) => l.code);
    expect(codes).not.toContain('3201'); expect(codes).not.toContain('3101');
  });
  it('rincian per akun tersortir kode dan baris nol dihilangkan', () => {
    const { ctx, svc } = setup();
    expect(svc.getProfitAndLoss(ctx, '2026-01-01', '2026-01-31').revenue.lines.map((l) => [l.code, l.amount])).toEqual([['4101', 7_000_000], ['4201', 3_000_000]]);
  });
  it('rentang tanggal memotong data dan jurnal yang dibalik net nol', () => {
    const { db, ctx, post, svc } = setup();
    expect(svc.getProfitAndLoss(ctx, '2026-02-01', '2026-02-28').netProfit).toBe(0);
    const extra = post('2026-02-10', [['1102', 900_000, 0], ['4101', 0, 900_000]]);
    expect(svc.getProfitAndLoss(ctx, '2026-02-01', '2026-02-28').netProfit).toBe(900_000);
    new ReversalService(db).reverseJournalEntry(ctx, extra.id, 'salah', '2026-02-11');
    expect(svc.getProfitAndLoss(ctx, '2026-02-01', '2026-02-28').netProfit).toBe(0);
  });
  it('jurnal CLOSING tidak mengubah laba rugi tahun yang ditutup', () => {
    const { ctx, post, svc } = setup();
    post('2026-12-31', [['4101', 7_000_000, 0], ['3301', 0, 7_000_000]], 'CLOSING');
    expect(svc.getProfitAndLoss(ctx, '2026-01-01', '2026-12-31').revenue.total).toBe(10_000_000);
  });
});
