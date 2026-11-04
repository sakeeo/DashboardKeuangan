import { describe, expect, it } from 'vitest';
import { InvoiceService } from '@main/services/invoice.service';
import { BillService } from '@main/services/bill.service';
import { PartyService } from '@main/services/party.service';
import { SettlementService } from '@main/services/settlement.service';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makeCashBank } from '../helpers/fixtures';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const fa = makeCashBank(db, ctx);
  const parties = new PartyService(db); const invoices = new InvoiceService(db); const bills = new BillService(db); const svc = new SettlementService(db);
  const pel = parties.create(ctx, { name: 'Pelanggan', partyType: 'CUSTOMER' }); const pem = parties.create(ctx, { name: 'Pemasok', partyType: 'VENDOR' });
  const inv = () => invoices.create(ctx, { partyId: pel.id, date: '2026-01-10', dueDate: '2026-02-10',
    lines: [{ revenueAccountId: acc['4101'], itemName: 'Barang', quantity: 1, unitPrice: 5_000_000 }] }, '2026-01-10');
  const bill = () => bills.create(ctx, { partyId: pem.id, date: '2026-01-10', dueDate: '2026-02-10',
    lines: [{ accountId: acc['5101'], itemName: 'Stok', quantity: 1, unitPrice: 5_000_000 }] }, '2026-01-10');
  const pay = (type: 'INVOICE' | 'BILL', id: string, amount: number, date = '2026-01-20') =>
    svc.pay(ctx, { documentType: type, documentId: id, date, financialAccountId: fa.bank, amount }, '2026-01-20');
  return { db, ctx, acc, fa, invoices, bills, svc, inv, bill, pay };
}

describe('SettlementService', () => {
  it('3.2/3.3 cicilan 2jt lalu 3jt: PARTIALLY_PAID → PAID, sisa 3jt → 0', () => {
    const { ctx, invoices, inv, pay } = setup(); const { invoiceId } = inv();
    expect(pay('INVOICE', invoiceId, 2_000_000)).toMatchObject({ newStatus: 'PARTIALLY_PAID', remaining: 3_000_000 });
    expect(pay('INVOICE', invoiceId, 3_000_000)).toMatchObject({ newStatus: 'PAID', remaining: 0 });
    expect(invoices.get(ctx, invoiceId)).toMatchObject({ status: 'PAID', paid: 5_000_000, outstanding: 0 });
  });
  it('3.4 pembayaran berlebih Rp6.000.000 ditolak tanpa jurnal baru', () => {
    const { db, inv, pay } = setup(); const { invoiceId } = inv();
    const before = db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get();
    expectCode(() => pay('INVOICE', invoiceId, 6_000_000), 'OVERPAYMENT_NOT_ALLOWED');
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(before);
    expect(db.prepare('SELECT COUNT(*) FROM settlements').pluck().get()).toBe(0);
  });
  it('jurnal pelunasan faktur: Dr Bank, Cr Piutang; saldo piutang turun', () => {
    const { db, ctx, svc, inv, pay } = setup(); const { invoiceId } = inv();
    const r = pay('INVOICE', invoiceId, 2_000_000);
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(r.journalId);
    expect(lines).toEqual([{ code: '1201', debit: 2_000_000, credit: 0 }, { code: '1301', debit: 0, credit: 2_000_000 }]);
    const tb = new LedgerService(db).getTrialBalance(ctx, '2026-12-31');
    expect(tb.rows.find((x) => x.code === '1301')!.debitBalance).toBe(3_000_000);
    expect(svc.list(ctx, 'INVOICE', invoiceId)).toHaveLength(1);
  });
  it('jurnal pembayaran tagihan: Dr Utang Usaha, Cr Bank', () => {
    const { db, bill, pay } = setup(); const { billId } = bill();
    const r = pay('BILL', billId, 5_000_000);
    expect(r.newStatus).toBe('PAID');
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(r.journalId);
    expect(lines).toEqual([{ code: '2101', debit: 5_000_000, credit: 0 }, { code: '1201', debit: 0, credit: 5_000_000 }]);
  });
  it('reverse pelunasan mengembalikan sisa tagihan dan status; ganda ditolak', () => {
    const { ctx, invoices, svc, inv, pay } = setup(); const { invoiceId } = inv();
    const r = pay('INVOICE', invoiceId, 2_000_000);
    svc.reverse(ctx, r.settlementId, 'Salah rekening', '2026-01-21');
    expect(invoices.get(ctx, invoiceId)).toMatchObject({ paid: 0, outstanding: 5_000_000, status: 'UNPAID' });
    expect(svc.list(ctx, 'INVOICE', invoiceId)[0].reversed).toBe(true);
    expectCode(() => svc.reverse(ctx, r.settlementId, 'lagi', '2026-01-22'), 'ALREADY_REVERSED');
  });
  it('menolak pelunasan faktur VOID dan tanggal sebelum tanggal faktur', () => {
    const { ctx, invoices, inv, pay } = setup(); const a = inv();
    expectCode(() => pay('INVOICE', a.invoiceId, 100, '2026-01-05'), 'VALIDATION_ERROR');
    invoices.void(ctx, a.invoiceId, 'batal', '2026-01-11');
    expectCode(() => pay('INVOICE', a.invoiceId, 100), 'INVALID_DOCUMENT_STATE');
  });
});
