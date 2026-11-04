import { describe, expect, it } from 'vitest';
import { InvoiceService } from '@main/services/invoice.service';
import { PartyService } from '@main/services/party.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const svc = new InvoiceService(db);
  const parties = new PartyService(db);
  const pelanggan = parties.create(ctx, { name: 'CV Sejahtera Abadi', partyType: 'CUSTOMER' });
  const pemasok = parties.create(ctx, { name: 'PT Sumber Makmur', partyType: 'VENDOR' });
  const input = (over: Record<string, unknown> = {}) => ({ partyId: pelanggan.id, date: '2026-01-10', dueDate: '2026-02-10',
    lines: [{ revenueAccountId: acc['4101'], itemName: 'Barang', quantity: 3, unitPrice: 1_000_000 }, { revenueAccountId: acc['4201'], itemName: 'Jasa', quantity: 1, unitPrice: 2_000_000 }], ...over });
  return { db, ctx, acc, svc, pelanggan, pemasok, input };
}

describe('InvoiceService', () => {
  it('3.1 membuat faktur Rp5.000.000: status UNPAID, jurnal Dr Piutang / Cr dua akun pendapatan', () => {
    const { db, ctx, svc, input } = setup();
    const r = svc.create(ctx, input(), '2026-01-10');
    expect(r).toMatchObject({ invoiceNumber: 'INV-202601-0001', total: 5_000_000 });
    const d = svc.get(ctx, r.invoiceId);
    expect(d).toMatchObject({ status: 'UNPAID', paid: 0, outstanding: 5_000_000 });
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(r.journalId);
    expect(lines).toEqual([{ code: '1301', debit: 5_000_000, credit: 0 }, { code: '4101', debit: 0, credit: 3_000_000 }, { code: '4201', debit: 0, credit: 2_000_000 }]);
  });
  it('menolak pihak yang hanya pemasok, jatuh tempo sebelum tanggal, dan akun non-pendapatan', () => {
    const { ctx, acc, svc, pemasok, input } = setup();
    expectCode(() => svc.create(ctx, input({ partyId: pemasok.id }), '2026-01-10'), 'VALIDATION_ERROR');
    expectCode(() => svc.create(ctx, input({ dueDate: '2026-01-01' }), '2026-01-10'), 'VALIDATION_ERROR');
    expectCode(() => svc.create(ctx, input({ lines: [{ revenueAccountId: acc['6301'], itemName: 'X', quantity: 1, unitPrice: 10 }] }), '2026-01-10'), 'VALIDATION_ERROR');
  });
  it('status awal OVERDUE bila jatuh tempo sudah lewat saat dibuat', () => {
    const { ctx, svc, input } = setup();
    const r = svc.create(ctx, input({ date: '2026-01-01', dueDate: '2026-01-05' }), '2026-01-20');
    expect(svc.get(ctx, r.invoiceId).status).toBe('OVERDUE');
  });
  it('void tanpa pembayaran membalik jurnal dan status VOID; dengan pembayaran ditolak', () => {
    const { db, ctx, svc, input } = setup();
    const a = svc.create(ctx, input(), '2026-01-10');
    svc.void(ctx, a.invoiceId, 'Salah pelanggan', '2026-01-11');
    expect(svc.get(ctx, a.invoiceId).status).toBe('VOID');
    const piutang = getMovements(db, ctx.businessId, null, '2026-12-31').find((m) => m.code === '1301')!;
    expect(piutang.debit - piutang.credit).toBe(0);
    const b = svc.create(ctx, input(), '2026-01-10');
    db.prepare('UPDATE invoices SET paid_amount = 1000 WHERE id = ?').run(b.invoiceId);
    expectCode(() => svc.void(ctx, b.invoiceId, 'x', '2026-01-11'), 'INVALID_DOCUMENT_STATE');
  });
  it('list memfilter status dan pencarian nama pelanggan', () => {
    const { ctx, svc, input } = setup();
    svc.create(ctx, input(), '2026-01-10');
    expect(svc.list(ctx, { status: 'UNPAID' })).toHaveLength(1);
    expect(svc.list(ctx, { status: 'PAID' })).toHaveLength(0);
    expect(svc.list(ctx, { q: 'sejahtera' })).toHaveLength(1);
  });
});
