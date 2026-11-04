import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';

function fixture() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const engine = new AccountingEngine(db);
  const post = (date: string, d: string, c: string, amt: number) => engine.post(
    { businessId: ctx.businessId, date, description: `${d}/${c}`, sourceModule: 'MANUAL' },
    [{ accountId: acc[d], debit: amt, credit: 0 }, { accountId: acc[c], debit: 0, credit: amt }]);
  post('2026-01-02', '1102', '3101', 1_000_000);   // modal
  post('2026-01-05', '1102', '4101', 500_000);     // penjualan
  post('2026-01-10', '6301', '1102', 200_000);     // listrik
  post('2026-01-12', '6501', '1502', 100_000);     // penyusutan
  return { db, ctx, acc, ledger: new LedgerService(db) };
}

describe('LedgerService', () => {
  it('2.1 saldo berjalan akun debit-normal', () => {
    const { ctx, acc, ledger } = fixture();
    const r = ledger.getLedger(ctx, acc['1102'], '2026-01-01', '2026-01-31');
    expect(r.opening).toBe(0);
    expect(r.rows.map((x) => x.balance)).toEqual([1_000_000, 1_500_000, 1_300_000]);
    expect(r.closing).toBe(1_300_000);
  });
  it('saldo awal = mutasi sebelum tanggal awal', () => {
    const { ctx, acc, ledger } = fixture();
    const r = ledger.getLedger(ctx, acc['1102'], '2026-01-05', '2026-01-31');
    expect(r.opening).toBe(1_000_000);
    expect(r.rows).toHaveLength(2);
    expect(r.closing).toBe(1_300_000);
  });
  it('2.2 saldo akun kredit-normal bernilai positif untuk kredit', () => {
    const { ctx, acc, ledger } = fixture();
    expect(ledger.getLedger(ctx, acc['3101'], '2026-01-01', '2026-01-31').closing).toBe(1_000_000);
  });
  it('2.3 neraca saldo seimbang dan akun kontra tampil di kolom kredit', () => {
    const { ctx, ledger } = fixture();
    const tb = ledger.getTrialBalance(ctx, '2026-01-31');
    expect(tb.totalDebit).toBe(1_600_000);
    expect(tb.totalCredit).toBe(1_600_000);
    expect(tb.balanced).toBe(true);
    const kontra = tb.rows.find((r) => r.code === '1502')!;
    expect(kontra).toMatchObject({ debitBalance: 0, creditBalance: 100_000 });
    expect(tb.rows.every((r) => r.debitBalance + r.creditBalance > 0)).toBe(true);
  });
  it('neraca saldo per tanggal lebih awal hanya memuat jurnal sampai tanggal itu', () => {
    const { ctx, ledger } = fixture();
    const tb = ledger.getTrialBalance(ctx, '2026-01-04');
    expect(tb.rows.map((r) => r.code)).toEqual(['1102', '3101']);
    expect(tb.balanced).toBe(true);
  });
  it('getMovements mendukung rentang dan pengecualian sumber', () => {
    const { ctx, db, acc } = fixture();
    const m = getMovements(db, ctx.businessId, '2026-01-05', '2026-01-31');
    expect(m.find((x) => x.accountId === acc['1102'])).toMatchObject({ debit: 500_000, credit: 200_000 });
    const ex = getMovements(db, ctx.businessId, null, '2026-01-31', { excludeSources: ['MANUAL'] });
    expect(ex.every((x) => x.debit === 0 && x.credit === 0)).toBe(true);
  });
});
