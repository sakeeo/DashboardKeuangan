import { describe, expect, it } from 'vitest';
import { EquityService } from '@main/services/equity.service';
import { TransactionService } from '@main/services/transaction.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makeCashBank } from '../helpers/fixtures';

function setup() {
  const db = createTestDb(); const { ctx } = makeBusiness(db); const fa = makeCashBank(db, ctx);
  const svc = new EquityService(db); const tx = new TransactionService(db);
  const lines = (journalId: string) => db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(journalId);
  const type = (id: string) => db.prepare('SELECT transaction_type FROM transactions WHERE id = ?').pluck().get(id);
  return { db, ctx, fa, svc, tx, lines, type };
}

describe('EquityService', () => {
  it('tambah modal Rp10.000.000 ke bank: Dr Bank, Cr Modal Pemilik, tipe CAPITAL', () => {
    const { ctx, fa, svc, lines, type } = setup();
    const r = svc.injectCapital(ctx, { date: '2026-01-10', amount: 10_000_000, financialAccountId: fa.bank, idempotencyKey: 'eq-key-0001' });
    expect(lines(r.journalId)).toEqual([{ code: '1201', debit: 10_000_000, credit: 0 }, { code: '3101', debit: 0, credit: 10_000_000 }]);
    expect(type(r.transactionId)).toBe('CAPITAL');
  });
  it('ambil uang pribadi Rp1.000.000: Dr Prive, Cr Kas, tipe DRAWING', () => {
    const { ctx, fa, svc, lines, type } = setup();
    const r = svc.withdrawDrawings(ctx, { date: '2026-01-11', amount: 1_000_000, financialAccountId: fa.kasToko, idempotencyKey: 'eq-key-0002' });
    expect(lines(r.journalId)).toEqual([{ code: '3201', debit: 1_000_000, credit: 0 }, { code: '1102', debit: 0, credit: 1_000_000 }]);
    expect(type(r.transactionId)).toBe('DRAWING');
  });
  it('modal dan prive tidak menyentuh pendapatan maupun beban', () => {
    const { db, ctx, fa, svc } = setup();
    svc.injectCapital(ctx, { date: '2026-01-10', amount: 10_000_000, financialAccountId: fa.bank, idempotencyKey: 'eq-key-0003' });
    svc.withdrawDrawings(ctx, { date: '2026-01-11', amount: 1_000_000, financialAccountId: fa.kasToko, idempotencyKey: 'eq-key-0004' });
    const pl = getMovements(db, ctx.businessId, null, '2026-12-31').filter((m) => m.type === 'REVENUE' || m.type === 'EXPENSE');
    expect(pl.every((m) => m.debit === 0 && m.credit === 0)).toBe(true);
  });
  it('idempotensi: kunci sama tidak menggandakan jurnal', () => {
    const { db, ctx, fa, svc } = setup();
    const input = { date: '2026-01-10', amount: 500_000, financialAccountId: fa.bank, idempotencyKey: 'eq-key-dup1' };
    const a = svc.injectCapital(ctx, input); const b = svc.injectCapital(ctx, input);
    expect(b).toMatchObject({ deduplicated: true, journalId: a.journalId });
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(1);
  });
  it('prive dapat dibatalkan lewat TransactionService.reverse dan muncul di list per tipe', () => {
    const { db, ctx, fa, svc, tx } = setup();
    const r = svc.withdrawDrawings(ctx, { date: '2026-01-11', amount: 1_000_000, financialAccountId: fa.kasToko, idempotencyKey: 'eq-key-0005' });
    expect(tx.list(ctx, { type: 'DRAWING' }).rows).toHaveLength(1);
    tx.reverse(ctx, r.transactionId, 'Salah catat', '2026-01-12');
    const prive = getMovements(db, ctx.businessId, null, '2026-01-31').find((m) => m.code === '3201')!;
    expect(prive.debit - prive.credit).toBe(0);
  });
});
