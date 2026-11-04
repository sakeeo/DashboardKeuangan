import { describe, expect, it } from 'vitest';
import { BillService } from '@main/services/bill.service';
import { PartyService } from '@main/services/party.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const svc = new BillService(db);
  const parties = new PartyService(db);
  const pemasok = parties.create(ctx, { name: 'PT Sumber Makmur', partyType: 'VENDOR' });
  const pelanggan = parties.create(ctx, { name: 'CV Sejahtera Abadi', partyType: 'CUSTOMER' });
  const input = (over: Record<string, unknown> = {}) => ({ partyId: pemasok.id, date: '2026-01-10', dueDate: '2026-02-10',
    lines: [{ accountId: acc['5101'], itemName: 'Stok barang', quantity: 1, unitPrice: 4_000_000 }, { accountId: acc['6201'], itemName: 'Sewa', quantity: 1, unitPrice: 1_200_000 }], ...over });
  return { db, ctx, acc, svc, pemasok, pelanggan, input };
}

describe('BillService', () => {
  it('membuat tagihan Rp5.200.000: UNPAID, jurnal Dr beban / Cr Utang Usaha', () => {
    const { db, ctx, svc, input } = setup();
    const r = svc.create(ctx, input(), '2026-01-10');
    expect(r).toMatchObject({ billNumber: 'BIL-202601-0001', total: 5_200_000 });
    expect(svc.get(ctx, r.billId)).toMatchObject({ status: 'UNPAID', paid: 0, outstanding: 5_200_000 });
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(r.journalId);
    expect(lines).toEqual([{ code: '5101', debit: 4_000_000, credit: 0 }, { code: '6201', debit: 1_200_000, credit: 0 }, { code: '2101', debit: 0, credit: 5_200_000 }]);
  });
  it('menerima baris ke akun aset (pembelian peralatan kredit)', () => {
    const { ctx, acc, svc, input } = setup();
    expect(() => svc.create(ctx, input({ lines: [{ accountId: acc['1501'], itemName: 'Mesin', quantity: 1, unitPrice: 9_000_000 }] }), '2026-01-10')).not.toThrow();
  });
  it('menolak pihak pelanggan-saja dan akun pendapatan', () => {
    const { ctx, acc, svc, pelanggan, input } = setup();
    expectCode(() => svc.create(ctx, input({ partyId: pelanggan.id }), '2026-01-10'), 'VALIDATION_ERROR');
    expectCode(() => svc.create(ctx, input({ lines: [{ accountId: acc['4101'], itemName: 'X', quantity: 1, unitPrice: 10 }] }), '2026-01-10'), 'VALIDATION_ERROR');
  });
  it('void tanpa pembayaran membalik utang usaha dan status VOID', () => {
    const { db, ctx, svc, input } = setup();
    const a = svc.create(ctx, input(), '2026-01-10');
    svc.void(ctx, a.billId, 'Salah input', '2026-01-11');
    expect(svc.get(ctx, a.billId).status).toBe('VOID');
    const utang = getMovements(db, ctx.businessId, null, '2026-12-31').find((m) => m.code === '2101')!;
    expect(utang.debit - utang.credit).toBe(0);
  });
  it('list memfilter status', () => {
    const { ctx, svc, input } = setup();
    svc.create(ctx, input(), '2026-01-10');
    expect(svc.list(ctx, { status: 'UNPAID' })).toHaveLength(1);
  });
});
