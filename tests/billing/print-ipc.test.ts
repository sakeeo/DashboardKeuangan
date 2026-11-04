import { describe, expect, it } from 'vitest';
import { registerBilling, type BillingPrintDeps } from '@main/ipc/billing.ipc';
import { registerCash } from '@main/ipc/cash.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { createServices } from '@main/services/container';
import { createTestDb } from '../helpers/db';

function setup(opts: { savePath?: string | undefined; printed?: boolean } = {}) {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  const invoke = (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any>;
  const written: { path: string; data: Buffer }[] = []; const htmls: string[] = []; const saved: string[] = []; let windows = 0;
  const printDeps: BillingPrintDeps = {
    showSaveDialog: async (name) => { saved.push(name); return 'savePath' in opts ? opts.savePath : 'C:/out/' + name; },
    writeFile: async (path, data) => { written.push({ path, data }); },
    createWindow: () => { windows += 1; return {
      loadHtml: async (h) => { htmls.push(h); }, printToPdf: async () => Buffer.from('%PDF-fake'),
      print: async () => opts.printed ?? true, close: () => {} }; }
  };
  const db = createTestDb(); const services = createServices(db); const register = createRouter(registrar);
  registerCash(register, services, db); registerBilling(register, services, db, printDeps);
  return { invoke, written, htmls, saved, windows: () => windows };
}

async function makeInvoice(invoke: (c: string, p?: unknown) => Promise<any>) {
  await invoke('business:setup', { name: 'Toko Berkah', businessType: 'RETAIL' });
  const accounts = (await invoke('coa:getAccounts')).data as { id: string; code: string }[];
  const party = (await invoke('party:create', { name: 'CV Sejahtera', partyType: 'CUSTOMER' })).data;
  const inv = await invoke('invoice:create', { partyId: party.id, date: '2026-01-10', dueDate: '2099-01-10',
    lines: [{ revenueAccountId: accounts.find((a) => a.code === '4101')!.id, itemName: 'Barang', quantity: 3, unitPrice: 1_000_000 }] });
  return inv.data as { invoiceId: string; invoiceNumber: string };
}

describe('billing:print', () => {
  it('mode pdf: dialog simpan, render HTML, tulis berkas', async () => {
    const t = setup(); const inv = await makeInvoice(t.invoke);
    const r = await t.invoke('billing:print', { kind: 'INVOICE', id: inv.invoiceId, mode: 'pdf' });
    expect(r).toMatchObject({ success: true, data: { done: true, filePath: `C:/out/Invoice-${inv.invoiceNumber}.pdf` } });
    expect(t.saved).toEqual([`Invoice-${inv.invoiceNumber}.pdf`]);
    expect(t.written).toHaveLength(1);
    expect(t.written[0].data.toString()).toBe('%PDF-fake');
    expect(t.htmls[0]).toContain('CV Sejahtera');
    expect(t.htmls[0]).toContain('Toko Berkah');
  });
  it('mode pdf: dialog dibatalkan tidak membuat window dan tidak menulis berkas', async () => {
    const t = setup({ savePath: undefined }); const inv = await makeInvoice(t.invoke);
    const r = await t.invoke('billing:print', { kind: 'INVOICE', id: inv.invoiceId, mode: 'pdf' });
    expect(r).toEqual({ success: true, data: { done: false } });
    expect(t.windows()).toBe(0); expect(t.written).toHaveLength(0);
  });
  it('mode print: terkirim = done true, dibatalkan = done false', async () => {
    const ok = setup(); const a = await makeInvoice(ok.invoke);
    expect((await ok.invoke('billing:print', { kind: 'INVOICE', id: a.invoiceId, mode: 'print' })).data).toEqual({ done: true });
    const no = setup({ printed: false }); const b = await makeInvoice(no.invoke);
    expect((await no.invoke('billing:print', { kind: 'INVOICE', id: b.invoiceId, mode: 'print' })).data).toEqual({ done: false });
  });
  it('id tidak dikenal: NOT_FOUND', async () => {
    const t = setup(); await makeInvoice(t.invoke);
    const r = await t.invoke('billing:print', { kind: 'BILL', id: 'tidak-ada', mode: 'pdf' });
    expect(r.success).toBe(false); expect(r.error.code).toBe('NOT_FOUND');
  });
  it('input tidak valid ditolak', async () => {
    const t = setup(); await makeInvoice(t.invoke);
    expect((await t.invoke('billing:print', { kind: 'LAIN', id: 'x', mode: 'pdf' })).error.code).toBe('VALIDATION_ERROR');
  });
});
