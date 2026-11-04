import { describe, expect, it } from 'vitest';
import { CashFlowService } from '@main/services/reporting/cash-flow.service';
import { OpeningBalanceService } from '@main/services/opening-balance.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makeCashBank } from '../helpers/fixtures';
import { makePoster } from '../helpers/post';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); makeCashBank(db, ctx); const post = makePoster(db, ctx, acc);
  new OpeningBalanceService(db).post(ctx, { date: '2026-01-01',
    assets: [{ accountId: acc['1102'], amount: 5_000_000 }, { accountId: acc['1201'], amount: 20_000_000 }],
    liabilities: [{ accountId: acc['2101'], amount: 3_000_000 }], equity: [{ accountId: acc['3101'], amount: 22_000_000 }] });
  post('2026-01-05', [['1102', 1_000_000, 0], ['4101', 0, 1_000_000]]);
  post('2026-01-06', [['1501', 5_000_000, 0], ['1102', 0, 5_000_000]]);
  post('2026-01-07', [['1201', 10_000_000, 0], ['3101', 0, 10_000_000]]);
  post('2026-01-08', [['3201', 1_000_000, 0], ['1102', 0, 1_000_000]]);
  post('2026-01-09', [['1102', 2_000_000, 0], ['1201', 0, 2_000_000]]);
  post('2026-01-31', [['6501', 100_000, 0], ['1502', 0, 100_000]]);
  return { db, ctx, acc, post, svc: new CashFlowService(db) };
}

describe('CashFlowService', () => {
  it('memisahkan operasi, investasi, pendanaan dan menutup ke saldo kas', () => {
    const { ctx, svc } = setup(); const r = svc.getCashFlow(ctx, '2026-01-01', '2026-01-31');
    expect(r.openingCash).toBe(25_000_000);
    expect(r.operating.total).toBe(1_000_000);
    expect(r.investing.total).toBe(-5_000_000);
    expect(r.financing.total).toBe(9_000_000);
    expect(r.netChange).toBe(5_000_000);
    expect(r.closingCash).toBe(30_000_000);
    expect(r.reconciles).toBe(true);
  });
  it('transfer antar rekening dan penyusutan tidak muncul', () => {
    const { ctx, svc } = setup(); const r = svc.getCashFlow(ctx, '2026-01-01', '2026-01-31');
    const labels = [...r.operating.lines, ...r.investing.lines, ...r.financing.lines].map((l) => l.label);
    expect(labels).not.toContain('Akumulasi Penyusutan Peralatan');
    expect(labels).toContain('Penarikan Pribadi (Prive)');
    expect(r.financing.lines.find((l) => l.label === 'Penarikan Pribadi (Prive)')!.amount).toBe(-1_000_000);
  });
  it('periode tanpa aktivitas: saldo awal = saldo akhir', () => {
    const { ctx, svc } = setup(); const r = svc.getCashFlow(ctx, '2026-02-01', '2026-02-28');
    expect(r).toMatchObject({ openingCash: 30_000_000, netChange: 0, closingCash: 30_000_000, reconciles: true });
  });
  it('penjualan campuran tunai + piutang hanya menghitung bagian kas', () => {
    const { ctx, post, svc } = setup();
    post('2026-02-05', [['1102', 600_000, 0], ['1301', 400_000, 0], ['4101', 0, 1_000_000]]);
    const r = svc.getCashFlow(ctx, '2026-02-01', '2026-02-28');
    expect(r.operating.total).toBe(600_000);
    expect(r.reconciles).toBe(true);
  });
  it('pelepasan aset: seluruh kontribusi berklasifikasi INVESTING', () => {
    const { ctx, post, svc } = setup();
    post('2026-03-10', [['1201', 5_000_000, 0], ['1502', 6_000_000, 0], ['8201', 1_000_000, 0], ['1501', 0, 12_000_000]]);
    const r = svc.getCashFlow(ctx, '2026-03-01', '2026-03-31');
    expect(r.investing.total).toBe(5_000_000);
    expect(r.operating.total).toBe(0);
    expect(r.reconciles).toBe(true);
  });
});
