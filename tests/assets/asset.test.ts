import { describe, expect, it } from 'vitest';
import { AssetService, monthlyDepreciation } from '@main/services/asset.service';
import { PeriodService } from '@main/services/accounting/period.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const svc = new AssetService(db);
  const reg = (over: Record<string, unknown> = {}) => svc.register(ctx, { name: 'Laptop', assetAccountId: acc['1501'], depreciationAccountId: acc['1502'],
    expenseAccountId: acc['6501'], acquisitionDate: '2026-01-15', cost: 12_000_000, residual: 0, usefulLifeMonths: 12, ...over });
  return { db, ctx, acc, svc, reg };
}

describe('monthlyDepreciation', () => {
  it('12jt / 0 / 12 bulan = 1jt per bulan', () => {
    for (let i = 0; i < 12; i++) expect(monthlyDepreciation(12_000_000, 0, 12, i)).toBe(1_000_000);
    expect(monthlyDepreciation(12_000_000, 0, 12, 12)).toBe(0);
  });
  it('sisa pembulatan masuk bulan terakhir; total = cost - residual', () => {
    const all = Array.from({ length: 7 }, (_, i) => monthlyDepreciation(10_000_000, 1_000_000, 7, i));
    expect(all).toEqual([1_285_714, 1_285_714, 1_285_714, 1_285_714, 1_285_714, 1_285_714, 1_285_716]);
    expect(all.reduce((a, b) => a + b, 0)).toBe(9_000_000);
  });
});
describe('AssetService', () => {
  it('suggestAccounts memetakan 1501 → 1502 + 6501', () => {
    const { ctx, acc, svc } = setup();
    expect(svc.suggestAccounts(ctx, acc['1501'])).toEqual({ depreciationAccountId: acc['1502'], expenseAccountId: acc['6501'] });
  });
  it('register menolak residual >= cost dan akun bertipe salah', () => {
    const { acc, reg } = setup();
    expectCode(() => reg({ residual: 12_000_000 }), 'VALIDATION_ERROR');
    expectCode(() => reg({ expenseAccountId: acc['4101'] }), 'VALIDATION_ERROR');
  });
  it('runDepreciation: jurnal Dr 6501 / Cr 1502 tanggal akhir bulan, idempoten', () => {
    const { db, ctx, svc, reg } = setup(); reg();
    expect(svc.runDepreciation(ctx, '2026-01')).toEqual({ posted: 1, skippedLocked: false });
    const j = db.prepare("SELECT je.journal_date, a.code, jl.debit, jl.credit FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id JOIN accounts a ON a.id = jl.account_id WHERE je.source_module='DEPRECIATION' ORDER BY jl.rowid").all();
    expect(j).toEqual([{ journal_date: '2026-01-31', code: '6501', debit: 1_000_000, credit: 0 }, { journal_date: '2026-01-31', code: '1502', debit: 0, credit: 1_000_000 }]);
    expect(svc.runDepreciation(ctx, '2026-01').posted).toBe(0);
  });
  it('runDepreciationUpTo menyusul bulan tertinggal dan menandai FULLY_DEPRECIATED di bulan terakhir', () => {
    const { ctx, svc, reg } = setup(); reg({ usefulLifeMonths: 3, cost: 3_000_000 });
    expect(svc.runDepreciationUpTo(ctx, '2026-03').posted).toBe(3);
    expect(svc.list(ctx)[0]).toMatchObject({ accumulated: 3_000_000, bookValue: 0, status: 'FULLY_DEPRECIATED' });
    expect(svc.runDepreciationUpTo(ctx, '2026-06').posted).toBe(0);
  });
  it('melewati periode terkunci dan melaporkannya', () => {
    const { db, ctx, svc, reg } = setup(); reg();
    new PeriodService(db).lock(ctx, '2026-02');
    expect(svc.runDepreciationUpTo(ctx, '2026-03')).toEqual({ posted: 2, skippedLockedPeriods: ['2026-02'] });
  });
  it('aset DISPOSED tidak disusutkan', () => {
    const { db, ctx, svc, reg } = setup(); const a = reg();
    db.prepare("UPDATE assets SET status='DISPOSED' WHERE id=?").run(a.id);
    expect(svc.runDepreciation(ctx, '2026-01').posted).toBe(0);
  });
});
