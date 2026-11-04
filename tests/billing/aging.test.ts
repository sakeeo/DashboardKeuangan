import { describe, expect, it } from 'vitest';
import { AgingService } from '@main/services/billing/aging.service';
import { BillService } from '@main/services/bill.service';
import { InvoiceService } from '@main/services/invoice.service';
import { PartyService } from '@main/services/party.service';
import { SettlementService } from '@main/services/settlement.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makeCashBank } from '../helpers/fixtures';

const TODAY = '2026-03-15';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const fa = makeCashBank(db, ctx);
  const parties = new PartyService(db); const invoices = new InvoiceService(db); const bills = new BillService(db);
  const settle = new SettlementService(db); const svc = new AgingService(db);
  const pel = parties.create(ctx, { name: 'Pelanggan', partyType: 'CUSTOMER' });
  const pem = parties.create(ctx, { name: 'Pemasok', partyType: 'VENDOR' });
  const inv = (date: string, dueDate: string, price = 1_000_000) => invoices.create(ctx, { partyId: pel.id, date, dueDate,
    lines: [{ revenueAccountId: acc['4101'], itemName: 'Barang', quantity: 1, unitPrice: price }] }, '2026-01-01');
  const A = inv('2026-01-01', '2026-03-20');
  const B = inv('2026-01-01', '2026-03-10');
  const C = inv('2026-01-01', '2026-02-01');
  const D = inv('2025-10-01', '2025-11-01');
  const E = inv('2026-01-01', '2026-03-01', 2_000_000);
  settle.pay(ctx, { documentType: 'INVOICE', documentId: E.invoiceId, date: '2026-01-10', financialAccountId: fa.bank, amount: 500_000 }, '2026-01-10');
  const F = inv('2026-01-01', '2026-02-01'); invoices.void(ctx, F.invoiceId, 'batal', '2026-01-02');
  const G = inv('2026-01-01', '2026-02-01');
  settle.pay(ctx, { documentType: 'INVOICE', documentId: G.invoiceId, date: '2026-01-10', financialAccountId: fa.bank, amount: 1_000_000 }, '2026-01-10');
  const bill = (dueDate: string) => bills.create(ctx, { partyId: pem.id, date: '2026-03-01', dueDate,
    lines: [{ accountId: acc['5101'], itemName: 'Stok', quantity: 1, unitPrice: 800_000 }] }, '2026-03-01');
  return { db, ctx, svc, invoices, bill, ids: { A, B, C, D, E } };
}

describe('AgingService', () => {
  it('refreshOverdue hanya menghitung baris yang berubah status', () => {
    const { ctx, svc, invoices, ids } = setup();
    expect(svc.refreshOverdue(ctx, TODAY)).toBe(3);
    expect(svc.refreshOverdue(ctx, TODAY)).toBe(0);
    for (const k of ['B', 'C', 'D', 'E'] as const) expect(invoices.get(ctx, ids[k].invoiceId).status).toBe('OVERDUE');
    expect(invoices.get(ctx, ids.A.invoiceId).status).toBe('UNPAID');
  });
  it('getAging mengelompokkan sisa tagihan per umur keterlambatan', () => {
    const { ctx, svc } = setup(); svc.refreshOverdue(ctx, TODAY);
    const r = svc.getAging(ctx, 'INVOICE', TODAY);
    expect(r.buckets).toEqual({
      BELUM_JATUH_TEMPO: { count: 1, amount: 1_000_000 },
      '0-30': { count: 2, amount: 2_500_000 },
      '31-60': { count: 1, amount: 1_000_000 },
      '61-90': { count: 0, amount: 0 },
      '>90': { count: 1, amount: 1_000_000 }
    });
    expect(r.total).toBe(5_500_000);
    expect(r.rows.find((x) => x.daysOverdue === 134)?.bucket).toBe('>90');
  });
  it('listAttention: yang terlambat dahulu (terlama), lalu tagihan jatuh tempo ≤ 7 hari', () => {
    const { ctx, svc, bill } = setup(); svc.refreshOverdue(ctx, TODAY);
    bill('2026-03-18'); bill('2026-03-30');
    const items = svc.listAttention(ctx, TODAY);
    expect(items.map((i) => i.kind)).toEqual(['INVOICE_OVERDUE', 'INVOICE_OVERDUE', 'INVOICE_OVERDUE', 'INVOICE_OVERDUE', 'BILL_DUE_SOON']);
    expect(items.slice(0, 4).map((i) => i.daysOverdue)).toEqual([134, 42, 14, 5]);
    expect(items[4]).toMatchObject({ daysUntilDue: 3, dueDate: '2026-03-18' });
  });
});
