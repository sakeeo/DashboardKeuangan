import { describe, expect, it } from 'vitest';
import { registerBilling } from '@main/ipc/billing.ipc';
import { registerCash } from '@main/ipc/cash.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { createServices } from '@main/services/container';
import { createTestDb } from '../helpers/db';

function fakeRegistrar() {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  return { registrar, invoke: (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any> };
}

describe('IPC tagihan', () => {
  it('alur pelanggan → faktur → bayar sebagian → aging', async () => {
    const db = createTestDb(); const { registrar, invoke } = fakeRegistrar();
    const register = createRouter(registrar); const services = createServices(db);
    registerCash(register, services, db); registerBilling(register, services, db);

    await invoke('business:setup', { name: 'Toko', businessType: 'RETAIL' });
    const fa = (await invoke('financialAccount:create', { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' })).data;
    const accounts = (await invoke('coa:getAccounts')).data as { id: string; code: string }[];
    const party = (await invoke('party:create', { name: 'CV Sejahtera', partyType: 'CUSTOMER' })).data;
    const inv = await invoke('invoice:create', { partyId: party.id, date: '2026-01-10', dueDate: '2099-01-10',
      lines: [{ revenueAccountId: accounts.find((a) => a.code === '4101')!.id, itemName: 'Barang', quantity: 3, unitPrice: 1_000_000 }] });
    expect(inv.success).toBe(true);
    expect(inv.data.total).toBe(3_000_000);

    const pay = await invoke('settlement:pay', { documentType: 'INVOICE', documentId: inv.data.invoiceId, date: '2026-01-11', financialAccountId: fa.id, amount: 1_000_000 });
    expect(pay.success).toBe(true);
    const detail = await invoke('invoice:get', { id: inv.data.invoiceId });
    expect(detail.data).toMatchObject({ status: 'PARTIALLY_PAID', outstanding: 2_000_000 });
    const aging = await invoke('aging:get', { type: 'INVOICE' });
    expect(aging.data.total).toBe(2_000_000);
    expect((await invoke('invoice:list', { status: 'PARTIALLY_PAID' })).data).toHaveLength(1);
  });

  it('payload pembayaran tidak valid ditolak VALIDATION_ERROR', async () => {
    const db = createTestDb(); const { registrar, invoke } = fakeRegistrar();
    registerBilling(createRouter(registrar), createServices(db), db);
    const res = await invoke('settlement:pay', { documentType: 'INVOICE', documentId: 'x', date: '2026-01-11', financialAccountId: 'y', amount: 0 });
    expect(res).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
});
