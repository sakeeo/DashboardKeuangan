import { describe, expect, it } from 'vitest';
import { AssetService } from '@main/services/asset.service';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makeCashBank } from '../helpers/fixtures';
import { expectCode } from '../helpers/expect-code';

function setup(acquisition = '2026-01-10', depreciateUpTo: string | null = '2026-06') {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const fa = makeCashBank(db, ctx); const svc = new AssetService(db);
  const asset = svc.register(ctx, { name: 'Laptop', assetAccountId: acc['1501'], depreciationAccountId: acc['1502'], expenseAccountId: acc['6501'],
    acquisitionDate: acquisition, cost: 12_000_000, residual: 0, usefulLifeMonths: 12 });
  if (depreciateUpTo) svc.runDepreciationUpTo(ctx, depreciateUpTo);
  const lines = (journalId: string) => db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(journalId);
  return { db, ctx, fa, svc, asset, lines };
}

describe('AssetService.dispose', () => {
  it('dijual di bawah nilai buku: rugi Rp1.000.000', () => {
    const { ctx, fa, svc, asset, lines } = setup();
    const r = svc.dispose(ctx, { assetId: asset.id, date: '2026-07-15', proceeds: 5_000_000, financialAccountId: fa.bank });
    expect(r.gainOrLoss).toBe(-1_000_000);
    expect(lines(r.journalId)).toEqual([{ code: '1201', debit: 5_000_000, credit: 0 }, { code: '1502', debit: 6_000_000, credit: 0 },
      { code: '8201', debit: 1_000_000, credit: 0 }, { code: '1501', debit: 0, credit: 12_000_000 }]);
  });
  it('dijual di atas nilai buku: untung Rp1.000.000', () => {
    const { ctx, fa, svc, asset, lines } = setup();
    const r = svc.dispose(ctx, { assetId: asset.id, date: '2026-07-15', proceeds: 7_000_000, financialAccountId: fa.bank });
    expect(r.gainOrLoss).toBe(1_000_000);
    expect(lines(r.journalId)).toEqual([{ code: '1201', debit: 7_000_000, credit: 0 }, { code: '1502', debit: 6_000_000, credit: 0 },
      { code: '1501', debit: 0, credit: 12_000_000 }, { code: '7201', debit: 0, credit: 1_000_000 }]);
  });
  it('dijual sama dengan nilai buku: tanpa untung/rugi', () => {
    const { ctx, fa, svc, asset, lines } = setup();
    const r = svc.dispose(ctx, { assetId: asset.id, date: '2026-07-15', proceeds: 6_000_000, financialAccountId: fa.bank });
    expect(r.gainOrLoss).toBe(0);
    expect((lines(r.journalId) as { code: string }[]).map((l) => l.code)).toEqual(['1201', '1502', '1501']);
  });
  it('neraca saldo seimbang setelah pelepasan dan status DISPOSED', () => {
    const { db, ctx, fa, svc, asset } = setup();
    svc.dispose(ctx, { assetId: asset.id, date: '2026-07-15', proceeds: 5_000_000, financialAccountId: fa.bank });
    expect(new LedgerService(db).getTrialBalance(ctx, '2026-12-31').balanced).toBe(true);
    expect(svc.list(ctx)[0].status).toBe('DISPOSED');
  });
  it('pelepasan kedua ditolak; hasil > 0 tanpa rekening ditolak', () => {
    const { ctx, fa, svc, asset } = setup();
    expectCode(() => svc.dispose(ctx, { assetId: asset.id, date: '2026-07-15', proceeds: 5_000_000 }), 'VALIDATION_ERROR');
    svc.dispose(ctx, { assetId: asset.id, date: '2026-07-15', proceeds: 0 });
    expectCode(() => svc.dispose(ctx, { assetId: asset.id, date: '2026-07-16', proceeds: 5_000_000, financialAccountId: fa.bank }), 'INVALID_DOCUMENT_STATE');
  });
  it('pelepasan memicu penyusutan yang tertinggal lebih dulu', () => {
    const { db, ctx, fa, svc, asset } = setup('2026-01-10', null);
    svc.dispose(ctx, { assetId: asset.id, date: '2026-04-10', proceeds: 9_000_000, financialAccountId: fa.bank });
    expect(db.prepare("SELECT COUNT(*) FROM journal_entries WHERE source_module = 'DEPRECIATION' AND description LIKE 'Penyusutan%'").pluck().get()).toBe(3);
    expect(db.prepare('SELECT SUM(amount) FROM depreciation_records').pluck().get()).toBe(3_000_000);
  });
});
