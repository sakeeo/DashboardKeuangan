import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { FinancialAccountService } from '@main/services/financial-account.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() { const db = createTestDb(); const { ctx, acc } = makeBusiness(db); return { db, ctx, acc, svc: new FinancialAccountService(db) }; }

describe('FinancialAccountService', () => {
  it('menautkan akun COA yang sudah ada dan saldo awal nol', () => {
    const { svc, ctx } = setup();
    const r = svc.create(ctx, { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' });
    expect(r).toMatchObject({ accountCode: '1102', kind: 'CASH', balance: 0, isActive: true });
  });
  it('mengalokasikan kode baru 1204 untuk bank tambahan', () => {
    const { svc, ctx } = setup();
    svc.create(ctx, { name: 'BCA', kind: 'BANK', existingAccountCode: '1201' });
    expect(svc.create(ctx, { name: 'BRI', kind: 'BANK', bankName: 'BRI' }).accountCode).toBe('1204');
  });
  it('menolak akun non-ASSET dan akun yang sudah tertaut', () => {
    const { svc, ctx } = setup();
    expectCode(() => svc.create(ctx, { name: 'X', kind: 'CASH', existingAccountCode: '4101' }), 'VALIDATION_ERROR');
    svc.create(ctx, { name: 'Kas', kind: 'CASH', existingAccountCode: '1102' });
    expectCode(() => svc.create(ctx, { name: 'Kas 2', kind: 'CASH', existingAccountCode: '1102' }), 'VALIDATION_ERROR');
  });
  it('list menampilkan saldo dari jurnal dan deactivate menolak saldo tidak nol', () => {
    const { db, svc, ctx, acc } = setup();
    const fa = svc.create(ctx, { name: 'Kas', kind: 'CASH', existingAccountCode: '1102' });
    new AccountingEngine(db).post({ businessId: ctx.businessId, date: '2026-01-02', description: 'modal', sourceModule: 'MANUAL' },
      [{ accountId: acc['1102'], debit: 100_000, credit: 0 }, { accountId: acc['3101'], debit: 0, credit: 100_000 }]);
    expect(svc.list(ctx)[0].balance).toBe(100_000);
    expectCode(() => svc.deactivate(ctx, fa.id), 'HAS_OUTSTANDING_BALANCE');
    const kosong = svc.create(ctx, { name: 'Bank Kosong', kind: 'BANK', existingAccountCode: '1202' });
    svc.deactivate(ctx, kosong.id);
    expect(svc.list(ctx).some((r) => r.id === kosong.id)).toBe(false);
    expect(svc.list(ctx, { includeInactive: true }).some((r) => r.id === kosong.id)).toBe(true);
  });
});
