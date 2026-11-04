import type Database from 'better-sqlite3';
import { requireCtx } from '../context';
import type { Services } from '../services/container';
import { documentFileName, renderDocumentHtml } from '../services/print/document-html';
import { renderPdf, sendToPrinter, type PrintWindowDeps } from '../services/print/document-printer';
import { todayLocal } from '../utils/clock';
import type { Register } from './router';

export interface BillingPrintDeps extends PrintWindowDeps {
  showSaveDialog(defaultName: string): Promise<string | undefined>;
  writeFile(path: string, data: Buffer): Promise<void>;
}

export function registerBilling(register: Register, s: Services, db: Database.Database, printDeps?: BillingPrintDeps): void {
  const ctx = () => requireCtx(db);
  const refreshed = () => { const c = ctx(); s.aging.refreshOverdue(c, todayLocal()); return c; };

  register('party:list', (i) => s.parties.list(ctx(), i ?? {}));
  register('party:create', (i) => s.parties.create(ctx(), i));
  register('party:update', (i) => s.parties.update(ctx(), i.id, i.patch));
  register('party:deactivate', (i) => { s.parties.deactivate(ctx(), i.id); return null; });

  register('invoice:create', (i) => s.invoices.create(ctx(), i, todayLocal()));
  register('invoice:get', (i) => s.invoices.get(ctx(), i.id));
  register('invoice:list', (i) => s.invoices.list(refreshed(), i ?? {}));
  register('invoice:void', (i) => { s.invoices.void(ctx(), i.id, i.reason, todayLocal()); return null; });

  register('bill:create', (i) => s.bills.create(ctx(), i, todayLocal()));
  register('bill:get', (i) => s.bills.get(ctx(), i.id));
  register('bill:list', (i) => s.bills.list(refreshed(), i ?? {}));
  register('bill:void', (i) => { s.bills.void(ctx(), i.id, i.reason, todayLocal()); return null; });

  register('settlement:pay', (i) => s.settlements.pay(ctx(), i, todayLocal()));
  register('settlement:list', (i) => s.settlements.list(ctx(), i.documentType, i.documentId));
  register('settlement:reverse', (i) => { s.settlements.reverse(ctx(), i.id, i.reason, todayLocal()); return null; });

  register('aging:get', (i) => s.aging.getAging(refreshed(), i.type, i.asOf ?? todayLocal()));
  register('attention:list', () => s.aging.listAttention(refreshed(), todayLocal()));

  if (printDeps) {
    register('billing:print', async (i) => {
      const c = ctx();
      const detail = i.kind === 'INVOICE' ? s.invoices.get(c, i.id) : s.bills.get(c, i.id);
      const header = s.business.getHeader() ?? { name: 'Usaha', address: null, phone: null, email: null, logoDataUrl: null };
      const html = renderDocumentHtml(i.kind, detail, header);
      if (i.mode === 'print') return { done: await sendToPrinter(printDeps, html) };
      const path = await printDeps.showSaveDialog(documentFileName(i.kind, detail.number));
      if (!path) return { done: false };
      await printDeps.writeFile(path, await renderPdf(printDeps, html));
      return { done: true, filePath: path };
    });
  }
}
