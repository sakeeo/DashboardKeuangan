import { describe, expect, it } from 'vitest';
import { FiscalClosingService } from '@main/services/accounting/fiscal-closing.service';
import { PeriodService } from '@main/services/accounting/period.service';
import { ProfitLossService } from '@main/services/reporting/profit-loss.service';
import { BalanceSheetService } from '@main/services/reporting/balance-sheet.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
  post('2026-01-02', [['1201', 20_000_000, 0], ['3101', 0, 20_000_000]]);
  post('2026-03-05', [['1102', 8_000_000, 0], ['4101', 0, 8_000_000]]);
  post('2026-06-08', [['6301', 1_000_000, 0], ['1102', 0, 1_000_000]]);
  post('2026-09-09', [['5101', 3_000_000, 0], ['1201', 0, 3_000_000]]);
  return { db, ctx, acc, post, svc: new FiscalClosingService(db) };
}

describe('FiscalClosingService', () => {
  it('menutup laba Rp4.000.000 ke Laba Ditahan, jurnal penutup seimbang', () => {
    const { db, ctx, svc } = setup();
    const r = svc.closeFiscalYear(ctx, 2026);
    expect(r.retainedEarningsAmount).toBe(4_000_000);
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY a.code').all(r.closingJournalId);
    expect(lines).toEqual([{ code: '3301', debit: 0, credit: 4_000_000 }, { code: '4101', debit: 8_000_000, credit: 0 },
      { code: '5101', debit: 0, credit: 3_000_000 }, { code: '6301', debit: 0, credit: 1_000_000 }]);
    expect(db.prepare('SELECT journal_date FROM journal_entries WHERE id=?').pluck().get(r.closingJournalId)).toBe('2026-12-31');
  });
  it('laba rugi 2026 tetap utuh, neraca menunjukkan Laba Ditahan dan tetap seimbang', () => {
    const { db, ctx, svc } = setup(); svc.closeFiscalYear(ctx, 2026);
    expect(new ProfitLossService(db).getProfitAndLoss(ctx, '2026-01-01', '2026-12-31').netProfit).toBe(4_000_000);
    const bs = new BalanceSheetService(db).getBalanceSheet(ctx, '2026-12-31');
    expect(bs.equity.lines.find((l) => l.code === '3301')!.amount).toBe(4_000_000);
    expect(bs.equity.lines.find((l) => l.name === 'Laba tahun berjalan')?.amount ?? 0).toBe(0);
    expect(bs.balanced).toBe(true);
  });
  it('mengunci seluruh periode tahun itu; unlock ditolak; tahun berikutnya bebas', () => {
    const { db, ctx, post, svc } = setup(); svc.closeFiscalYear(ctx, 2026);
    expectCode(() => post('2026-05-01', [['1102', 1, 0], ['4101', 0, 1]]), 'PERIOD_LOCKED');
    expectCode(() => new PeriodService(db).unlock(ctx, '2026-01'), 'PERIOD_LOCKED');
    expect(() => post('2027-01-05', [['1102', 1, 0], ['4101', 0, 1]])).not.toThrow();
    expect(svc.list(ctx)).toHaveLength(1);
  });
  it('menolak tutup ganda dan tahun tanpa saldo laba rugi', () => {
    const { ctx, svc } = setup(); svc.closeFiscalYear(ctx, 2026);
    expectCode(() => svc.closeFiscalYear(ctx, 2026), 'INVALID_DOCUMENT_STATE');
    expectCode(() => svc.closeFiscalYear(ctx, 2030), 'VALIDATION_ERROR');
  });
  it('tahun rugi: Debit Laba Ditahan', () => {
    const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
    post('2026-02-01', [['6301', 500_000, 0], ['1102', 0, 500_000]]);
    const r = new FiscalClosingService(db).closeFiscalYear(ctx, 2026);
    expect(r.retainedEarningsAmount).toBe(-500_000);
    expect(db.prepare("SELECT debit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? AND a.code = '3301'").pluck().get(r.closingJournalId)).toBe(500_000);
  });
});
