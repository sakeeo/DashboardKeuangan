import { describe, expect, it } from 'vitest';
import { AccountService } from '@main/services/accounting/account.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  return { db, ctx, acc, svc: new AccountService(db) };
}
function addHistory(db: ReturnType<typeof createTestDb>, ctx: { businessId: string }, a: string, b: string) {
  db.prepare("INSERT INTO journal_entries (id, business_id, journal_number, journal_date, description, source_module) VALUES ('jx', ?, 'JRN-202601-0001', '2026-01-01', 'x', 'MANUAL')").run(ctx.businessId);
  db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('lx1','jx',?,10,0)").run(a);
  db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('lx2','jx',?,0,10)").run(b);
}

describe('AccountService', () => {
  it('list mengembalikan 30 akun terurut kode', () => {
    const { svc, ctx } = setup(); const rows = svc.list(ctx);
    expect(rows).toHaveLength(30);
    expect(rows[0].code).toBe('1101');
    expect(rows.at(-1)!.code).toBe('8201');
  });
  it('create menurunkan saldo normal dari tipe dan menolak kode ganda', () => {
    const { svc, ctx } = setup();
    const row = svc.create(ctx, { code: '1205', name: 'BRI', type: 'ASSET' });
    expect(row.normal).toBe('DEBIT');
    expectCode(() => svc.create(ctx, { code: '1205', name: 'Dobel', type: 'ASSET' }), 'DUPLICATE_ACCOUNT_CODE');
  });
  it('menolak kode yang tidak cocok dengan tipe', () => {
    const { svc, ctx } = setup();
    expectCode(() => svc.create(ctx, { code: '9999', name: 'X', type: 'ASSET' }), 'INVALID_ACCOUNT_CODE');
    expectCode(() => svc.create(ctx, { code: '4999', name: 'X', type: 'EXPENSE' }), 'INVALID_ACCOUNT_CODE');
  });
  it('akun sistem tidak bisa dinonaktifkan atau dihapus', () => {
    const { svc, ctx, acc } = setup();
    expectCode(() => svc.setActive(ctx, acc['1301'], false), 'SYSTEM_ACCOUNT_PROTECTED');
    expectCode(() => svc.remove(ctx, acc['1301']), 'SYSTEM_ACCOUNT_PROTECTED');
  });
  it('akun non-sistem berriwayat tidak bisa dinonaktifkan; tanpa riwayat bisa dihapus', () => {
    const { db, svc, ctx, acc } = setup();
    addHistory(db, ctx, acc['1202'], acc['4101']);
    expect(svc.hasHistory(ctx, acc['1202'])).toBe(true);
    expectCode(() => svc.setActive(ctx, acc['1202'], false), 'HAS_OUTSTANDING_BALANCE');
    const baru = svc.create(ctx, { code: '6902', name: 'Lain', type: 'EXPENSE' });
    svc.remove(ctx, baru.id);
    expect(svc.list(ctx).some((r) => r.code === '6902')).toBe(false);
  });
  it('rename mengubah nama saja', () => {
    const { svc, ctx, acc } = setup();
    expect(svc.rename(ctx, acc['1202'], 'BCA Cadangan').name).toBe('BCA Cadangan');
  });
});
