import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { PeriodService } from '@main/services/accounting/period.service';
import type { JournalEntryInput, JournalLineInput } from '@shared/types';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const engine = new AccountingEngine(db);
  const entry = (date = '2026-01-10'): JournalEntryInput => ({ businessId: ctx.businessId, date, description: 'uji', sourceModule: 'MANUAL', createdBy: ctx.userId });
  const jual = (amount = 1_000_000): JournalLineInput[] => [
    { accountId: acc['1102'], debit: amount, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: amount }];
  const count = (t: string) => db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get() as number;
  return { db, ctx, acc, engine, entry, jual, count };
}

describe('AccountingEngine.post', () => {
  it('1.1 memposting pemasukan Rp1.000.000 sebagai jurnal POSTED seimbang', () => {
    const { engine, entry, jual, count, db } = setup();
    const r = engine.post(entry(), jual());
    expect(r.journalNumber).toBe('JRN-202601-0001');
    expect(count('journal_entries')).toBe(1);
    expect(count('journal_lines')).toBe(2);
    expect(db.prepare('SELECT status FROM journal_entries WHERE id=?').pluck().get(r.id)).toBe('POSTED');
    expect(engine.post(entry(), jual()).journalNumber).toBe('JRN-202601-0002');
  });
  it('1.2 menolak jurnal timpang 500.000 vs 400.000 tanpa menyimpan apa pun', () => {
    const { engine, entry, acc, count } = setup();
    expectCode(() => engine.post(entry(), [
      { accountId: acc['1102'], debit: 500_000, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 400_000 }]), 'UNBALANCED_JOURNAL_ERROR');
    expect(count('journal_entries')).toBe(0);
    expect(count('journal_lines')).toBe(0);
  });
  it('INV-1: selisih Rp1 pun ditolak', () => {
    const { engine, entry, acc } = setup();
    expectCode(() => engine.post(entry(), [
      { accountId: acc['1102'], debit: 1_000_001, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 1_000_000 }]), 'UNBALANCED_JOURNAL_ERROR');
  });
  it('INV-2: satu baris ditolak MIN_LINES', () => {
    const { engine, entry, acc } = setup();
    expectCode(() => engine.post(entry(), [{ accountId: acc['1102'], debit: 5, credit: 0 }]), 'MIN_LINES');
  });
  it('INV-3: baris negatif, pecahan, dua-sisi, dan nol ditolak', () => {
    const { engine, entry, acc } = setup();
    const a = acc['1102']; const b = acc['4101'];
    expectCode(() => engine.post(entry(), [{ accountId: a, debit: -5, credit: 0 }, { accountId: b, debit: 0, credit: -5 }]), 'NEGATIVE_AMOUNT');
    expectCode(() => engine.post(entry(), [{ accountId: a, debit: 10.5, credit: 0 }, { accountId: b, debit: 0, credit: 10.5 }]), 'INVALID_AMOUNT');
    expectCode(() => engine.post(entry(), [{ accountId: a, debit: 5, credit: 5 }, { accountId: b, debit: 0, credit: 0 }]), 'INVALID_AMOUNT');
    expectCode(() => engine.post(entry(), [{ accountId: a, debit: 0, credit: 0 }, { accountId: b, debit: 0, credit: 0 }]), 'INVALID_AMOUNT');
  });
  it('INV-7: menolak posting ke periode LOCKED, bulan lain tetap boleh', () => {
    const { db, ctx, engine, entry, jual, count } = setup();
    new PeriodService(db).lock(ctx, '2026-01');
    expectCode(() => engine.post(entry('2026-01-20'), jual()), 'PERIOD_LOCKED');
    expect(count('journal_entries')).toBe(0);
    expect(engine.post(entry('2026-02-02'), jual()).journalNumber).toBe('JRN-202602-0001');
  });
  it('menolak akun tak dikenal dan akun nonaktif', () => {
    const { db, engine, entry, acc } = setup();
    expectCode(() => engine.post(entry(), [{ accountId: 'x', debit: 5, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 5 }]), 'ACCOUNT_NOT_FOUND');
    db.prepare('UPDATE accounts SET is_active = 0 WHERE id = ?').run(acc['1202']);
    expectCode(() => engine.post(entry(), [{ accountId: acc['1202'], debit: 5, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 5 }]), 'ACCOUNT_INACTIVE');
  });
  it('atomik: rollback transaksi pemanggil membatalkan jurnal', () => {
    const { db, engine, entry, jual, count } = setup();
    expect(() => db.transaction(() => { engine.post(entry(), jual()); throw new Error('boom'); })()).toThrow('boom');
    expect(count('journal_entries')).toBe(0);
    expect(count('journal_lines')).toBe(0);
  });
});
