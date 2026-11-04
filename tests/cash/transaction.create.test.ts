import { describe, expect, it } from 'vitest';
import { TransactionService } from '@main/services/transaction.service';
import { PeriodService } from '@main/services/accounting/period.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { categoryId, makeCashBank } from '../helpers/fixtures';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const fa = makeCashBank(db, ctx); const svc = new TransactionService(db);
  const lines = (journalId: string) => db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(journalId);
  return { db, ctx, acc, fa, svc, lines };
}
const base = { date: '2026-01-10', amount: 1_000_000 };

describe('TransactionService.create', () => {
  it('1.1 pemasukan tunai: Debit Kas Toko, Kredit Penjualan; tertaut ke jurnal', () => {
    const { db, ctx, fa, svc, lines } = setup();
    const r = svc.create(ctx, { type: 'INCOME', ...base, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'key-0001-aaaa' });
    expect(r.transactionNumber).toBe('TRX-202601-0001');
    expect(lines(r.journalId)).toEqual([{ code: '1102', debit: 1_000_000, credit: 0 }, { code: '4101', debit: 0, credit: 1_000_000 }]);
    expect(db.prepare('SELECT journal_entry_id FROM transactions WHERE id=?').pluck().get(r.transactionId)).toBe(r.journalId);
  });
  it('pengeluaran: Debit Beban Listrik, Kredit Bank', () => {
    const { db, ctx, fa, svc, lines } = setup();
    const r = svc.create(ctx, { type: 'EXPENSE', ...base, amount: 500_000, categoryId: categoryId(db, ctx, 'Listrik, air & internet'), financialAccountId: fa.bank, idempotencyKey: 'key-0002-aaaa' });
    expect(lines(r.journalId)).toEqual([{ code: '6301', debit: 500_000, credit: 0 }, { code: '1201', debit: 0, credit: 500_000 }]);
  });
  it('INV-6: transfer tidak menyentuh pendapatan/beban', () => {
    const { db, ctx, fa, svc, lines } = setup();
    const r = svc.create(ctx, { type: 'TRANSFER', ...base, amount: 2_000_000, fromFinancialAccountId: fa.bank, toFinancialAccountId: fa.kasToko, idempotencyKey: 'key-0003-aaaa' });
    expect(lines(r.journalId)).toEqual([{ code: '1102', debit: 2_000_000, credit: 0 }, { code: '1201', debit: 0, credit: 2_000_000 }]);
    const pl = getMovements(db, ctx.businessId, null, '2026-12-31').filter((m) => m.type === 'REVENUE' || m.type === 'EXPENSE');
    expect(pl.every((m) => m.debit === 0 && m.credit === 0)).toBe(true);
  });
  it('INV-8: idempotencyKey sama tidak menggandakan transaksi maupun jurnal', () => {
    const { db, ctx, fa, svc } = setup();
    const input = { type: 'INCOME' as const, ...base, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'key-dup-0001' };
    const a = svc.create(ctx, input); const b = svc.create(ctx, input);
    expect(b).toMatchObject({ deduplicated: true, transactionId: a.transactionId, journalId: a.journalId });
    expect(db.prepare('SELECT COUNT(*) FROM transactions').pluck().get()).toBe(1);
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(1);
  });
  it('menolak kategori bertipe salah dan transfer ke rekening yang sama', () => {
    const { db, ctx, fa, svc } = setup();
    expectCode(() => svc.create(ctx, { type: 'INCOME', ...base, categoryId: categoryId(db, ctx, 'Promosi'), financialAccountId: fa.kasToko, idempotencyKey: 'key-0004-aaaa' }), 'CATEGORY_TYPE_MISMATCH');
    expectCode(() => svc.create(ctx, { type: 'TRANSFER', ...base, fromFinancialAccountId: fa.bank, toFinancialAccountId: fa.bank, idempotencyKey: 'key-0005-aaaa' }), 'SAME_ACCOUNT_TRANSFER');
  });
  it('menolak nominal nol, negatif, dan pecahan (zod)', () => {
    const { db, ctx, fa, svc } = setup();
    for (const amount of [0, -5, 10.5]) {
      expect(() => svc.create(ctx, { type: 'INCOME', date: '2026-01-10', amount, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'key-0006-aaaa' })).toThrow();
    }
  });
  it('periode terkunci: PERIOD_LOCKED dan tidak ada baris tersisa', () => {
    const { db, ctx, fa, svc } = setup();
    new PeriodService(db).lock(ctx, '2026-01');
    expectCode(() => svc.create(ctx, { type: 'INCOME', ...base, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'key-0007-aaaa' }), 'PERIOD_LOCKED');
    expect(db.prepare('SELECT COUNT(*) FROM transactions').pluck().get()).toBe(0);
  });
});
