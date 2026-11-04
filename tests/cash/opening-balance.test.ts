import { describe, expect, it } from 'vitest';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { OpeningBalanceService, suggestEquity } from '@main/services/opening-balance.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const input = (equity = 22_000_000) => ({ date: '2026-01-01',
    assets: [{ accountId: acc['1102'], amount: 5_000_000 }, { accountId: acc['1201'], amount: 20_000_000 }],
    liabilities: [{ accountId: acc['2101'], amount: 3_000_000 }],
    equity: [{ accountId: acc['3101'], amount: equity }] });
  return { db, ctx, acc, input, svc: new OpeningBalanceService(db) };
}

describe('OpeningBalanceService', () => {
  it('suggestEquity = aset - liabilitas', () => { expect(suggestEquity(25_000_000, 3_000_000)).toBe(22_000_000); });
  it('menyimpan saldo awal seimbang sebagai satu jurnal 4 baris', () => {
    const { db, ctx, input, svc } = setup();
    const r = svc.post(ctx, input());
    expect(db.prepare('SELECT COUNT(*) FROM journal_lines WHERE journal_entry_id=?').pluck().get(r.journalId)).toBe(4);
    expect(db.prepare('SELECT transaction_type FROM transactions WHERE id=?').pluck().get(r.transactionId)).toBe('OPENING_BALANCE');
    expect(new LedgerService(db).getTrialBalance(ctx, '2026-01-31').balanced).toBe(true);
    expect(svc.exists(ctx)).toBe(true);
  });
  it('menolak saldo awal timpang tanpa menyimpan', () => {
    const { db, ctx, input, svc } = setup();
    try { svc.post(ctx, input(21_000_000)); throw new Error('harus gagal'); } catch (e: any) {
      expect(e.code).toBe('OPENING_BALANCE_UNBALANCED');
      expect(e.details).toEqual({ assets: 25_000_000, liabilitiesPlusEquity: 24_000_000, diff: 1_000_000 });
    }
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(0);
    expect(db.prepare('SELECT COUNT(*) FROM transactions').pluck().get()).toBe(0);
  });
  it('menolak saldo awal kedua dengan OPENING_BALANCE_EXISTS', () => {
    const { ctx, input, svc } = setup();
    svc.post(ctx, input());
    expectCode(() => svc.post(ctx, input()), 'OPENING_BALANCE_EXISTS');
  });
  it('menolak akun bertipe salah pada kelompok aset', () => {
    const { ctx, acc, input, svc } = setup();
    expectCode(() => svc.post(ctx, { ...input(), assets: [{ accountId: acc['4101'], amount: 25_000_000 }] }), 'VALIDATION_ERROR');
  });
});
