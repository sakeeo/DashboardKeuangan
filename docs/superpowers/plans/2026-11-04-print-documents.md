# Cetak Invoice dan Tagihan Pemasok Implementation Plan

> **Revisi:** mode cetak ke printer dibatalkan. Fitur ini hanya Simpan PDF. Kanal IPC jadi `billing:pdf` `{ kind, id }`, tanpa `mode`, tanpa `webContents.print()`, tanpa tombol Cetak. Bagian di bawah yang menyebut cetak ke printer sudah tidak berlaku.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pengguna bisa menyimpan PDF atau mencetak ke printer untuk invoice ke pelanggan dan tagihan dari pemasok dari halaman Tagihan.

**Architecture:** Fungsi murni merender HTML A4 dari `DocDetail` plus `BusinessHeader`. Window Electron tersembunyi memuat HTML itu; `printToPDF` untuk Simpan PDF dan `webContents.print()` untuk printer, sehingga tampilan keduanya sama. Main membaca data, merender, mencetak; renderer hanya mengirim `{ kind, id, mode }` lewat kanal `billing:print`.

**Tech Stack:** Electron (`BrowserWindow`), TypeScript, zod, React, vitest (+ jsdom untuk renderer).

Spesifikasi: `docs/superpowers/specs/2026-11-04-print-documents-design.md`.

## Global Constraints

- Satu templat HTML/CSS A4 untuk Simpan PDF dan Cetak; pdfkit tidak dipakai untuk fitur ini.
- Window cetak: `sandbox: true`, `nodeIntegration: false`, `contextIsolation: true`, `javascript: false`.
- Semua teks dari data di-escape HTML. Logo hanya dipakai bila lolos `decodeLogo`.
- Status tidak bergantung pada warna saja: tanda teks "LUNAS" dan "BATAL".
- Teks UI berbahasa Indonesia sehari-hari; Rupiah lewat `formatIDR` dari `@shared/money`.
- Kanal IPC baru hanya jalan saat aplikasi tidak terkunci (jangan tambah ke `openPrefixes`).
- Di luar cakupan: rekening/instruksi pembayaran, kwitansi pembayaran, cetak laporan, templat yang bisa dipilih.
- Perintah uji: `npx vitest run <berkas>`; cek tipe: `npm run typecheck`.

## Struktur Berkas

| Berkas | Tanggung jawab |
|---|---|
| Create `src/main/services/print/document-html.ts` | Fungsi murni: HTML dokumen, `esc`, `formatDateId`, `documentFileName` |
| Create `src/main/services/print/document-printer.ts` | `PrintWindow`/`PrintWindowDeps`, `renderPdf`, `sendToPrinter` (selalu menutup window) |
| Create `src/main/services/print/electron-print-window.ts` | Adaptor `BrowserWindow` asli (tanpa uji unit) |
| Modify `src/shared/ipc/billing.ts` | Kanal `billing:print` |
| Modify `src/main/ipc/billing.ipc.ts` | Handler `billing:print`, tipe `BillingPrintDeps` |
| Modify `src/main/index.ts` | Menyuntik deps cetak |
| Create `src/renderer/src/components/billing/PrintActions.tsx` | Tombol PDF dan Cetak per baris |
| Modify `src/renderer/src/pages/BillsPage.tsx` | Memasang `PrintActions` di kolom Aksi |
| Create `tests/print/document-html.test.ts`, `tests/print/document-printer.test.ts`, `tests/billing/print-ipc.test.ts`, `tests/renderer/print-actions.test.tsx` | Pengujian |
| Modify `docs/RELEASE_CHECKLIST.md`, `docs/superpowers/specs/2026-11-04-print-documents-design.md` | Dokumentasi |

---

### Task 1: Templat HTML dokumen

**Files:**
- Create: `src/main/services/print/document-html.ts`
- Test: `tests/print/document-html.test.ts`

**Interfaces:**
- Consumes: `DocDetail` (`src/main/services/billing/documents.ts`), `DocKind`/`DocStatus` (`src/main/services/billing/shared.ts`), `BusinessHeader` (`@shared/types`), `decodeLogo`/`headerLines` (`src/main/services/export/header.ts`), `formatIDR` (`@shared/money`).
- Produces:
  - `esc(s: string): string`
  - `formatDateId(iso: string): string` → `'4 Nov 2026'`
  - `documentFileName(kind: DocKind, number: string): string` → `'Invoice-INV-0001.pdf'` / `'Tagihan-BIL-0001.pdf'`
  - `renderDocumentHtml(kind: DocKind, d: DocDetail, header: BusinessHeader): string`

- [ ] **Step 1: Tulis uji yang gagal**

Buat `tests/print/document-html.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { DocDetail } from '@main/services/billing/documents';
import { documentFileName, esc, formatDateId, renderDocumentHtml } from '@main/services/print/document-html';
import { formatIDR } from '@shared/money';
import type { BusinessHeader } from '@shared/types';

const header = (over: Partial<BusinessHeader> = {}): BusinessHeader =>
  ({ name: 'Toko Berkah', address: 'Jl. Melati 5', phone: '0812', email: 'toko@example.com', logoDataUrl: null, ...over });

const detail = (over: Partial<DocDetail> = {}): DocDetail => ({
  id: '1', number: 'INV-0001', partyId: 'p1', partyName: 'CV Maju', date: '2026-11-04', dueDate: '2026-11-18',
  total: 3_500_000, paid: 1_000_000, outstanding: 2_500_000, status: 'PARTIALLY_PAID', notes: null, journalId: 'j1',
  lines: [
    { itemName: 'Kursi', quantity: 2, unitPrice: 1_500_000, subtotal: 3_000_000, accountId: 'a' },
    { itemName: 'Ongkir', quantity: 1, unitPrice: 500_000, subtotal: 500_000, accountId: 'a' }
  ],
  ...over
});

describe('renderDocumentHtml', () => {
  it('memuat judul, nomor, pihak, kop, item, dan total', () => {
    const html = renderDocumentHtml('INVOICE', detail(), header());
    for (const t of ['Invoice', 'INV-0001', 'CV Maju', 'Toko Berkah', 'Jl. Melati 5', 'Kursi', 'Ongkir', '4 Nov 2026', '18 Nov 2026', 'Ditagihkan kepada'])
      expect(html).toContain(t);
    for (const n of [3_500_000, 1_000_000, 2_500_000, 1_500_000]) expect(html).toContain(formatIDR(n));
  });

  it('tagihan pemasok memakai judul dan label sendiri', () => {
    const html = renderDocumentHtml('BILL', detail({ number: 'BIL-0001' }), header());
    expect(html).toContain('Tagihan Pemasok');
    expect(html).toContain('Dari pemasok');
    expect(html).not.toContain('Ditagihkan kepada');
  });

  it('meng-escape teks dari data', () => {
    const html = renderDocumentHtml('INVOICE', detail({ partyName: '<script>alert(1)</script>', notes: 'a & "b"' }), header({ name: 'Toko <b>' }));
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('a &amp; &quot;b&quot;');
    expect(html).toContain('Toko &lt;b&gt;');
  });

  it('tanda LUNAS dan BATAL hanya untuk status terkait', () => {
    expect(renderDocumentHtml('INVOICE', detail({ status: 'PAID', paid: 3_500_000, outstanding: 0 }), header())).toContain('LUNAS');
    expect(renderDocumentHtml('INVOICE', detail({ status: 'VOID' }), header())).toContain('BATAL');
    const open = renderDocumentHtml('INVOICE', detail(), header());
    expect(open).not.toContain('LUNAS');
    expect(open).not.toContain('BATAL');
  });

  it('logo valid dipakai, logo tidak valid dilewati', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    expect(renderDocumentHtml('INVOICE', detail(), header({ logoDataUrl: png }))).toContain(`<img class="logo" src="${png}"`);
    expect(renderDocumentHtml('INVOICE', detail(), header({ logoDataUrl: 'data:text/html;base64,PHNjcmlwdD4=' }))).not.toContain('<img');
    expect(renderDocumentHtml('INVOICE', detail(), header())).not.toContain('<img');
  });

  it('catatan hanya tampil bila ada', () => {
    expect(renderDocumentHtml('INVOICE', detail({ notes: 'Transfer ke BCA' }), header())).toContain('Transfer ke BCA');
    expect(renderDocumentHtml('INVOICE', detail({ notes: null }), header())).not.toContain('Catatan');
  });
});

describe('helper', () => {
  it('formatDateId', () => { expect(formatDateId('2026-11-04')).toBe('4 Nov 2026'); expect(formatDateId('2026-05-31')).toBe('31 Mei 2026'); });
  it('esc', () => { expect(esc(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'); });
  it('documentFileName membersihkan karakter berbahaya', () => {
    expect(documentFileName('INVOICE', 'INV-0001')).toBe('Invoice-INV-0001.pdf');
    expect(documentFileName('BILL', 'BIL/2026:01')).toBe('Tagihan-BIL_2026_01.pdf');
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/print/document-html.test.ts`
Expected: FAIL, "Failed to resolve import ... document-html".

- [ ] **Step 3: Implementasi**

Buat `src/main/services/print/document-html.ts`:

```ts
import { formatIDR } from '@shared/money';
import type { BusinessHeader } from '@shared/types';
import type { DocDetail } from '../billing/documents';
import type { DocKind, DocStatus } from '../billing/shared';
import { decodeLogo, headerLines } from '../export/header';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const TITLE: Record<DocKind, string> = { INVOICE: 'Invoice', BILL: 'Tagihan Pemasok' };
const PARTY_LABEL: Record<DocKind, string> = { INVOICE: 'Ditagihkan kepada', BILL: 'Dari pemasok' };
const STATUS_LABEL: Record<DocStatus, string> = {
  UNPAID: 'Belum lunas', PARTIALLY_PAID: 'Dibayar sebagian', PAID: 'Lunas', OVERDUE: 'Lewat jatuh tempo', VOID: 'Dibatalkan'
};

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function formatDateId(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

export function documentFileName(kind: DocKind, number: string): string {
  return `${kind === 'INVOICE' ? 'Invoice' : 'Tagihan'}-${number.replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;
}

const CSS = `
@page { size: A4; margin: 15mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 11pt/1.45 "Segoe UI", Arial, sans-serif; color: #111; }
.top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #111; padding-bottom: 12px; }
.brand { display: flex; gap: 12px; align-items: center; }
.logo { max-height: 56px; max-width: 120px; object-fit: contain; }
.brand h1 { margin: 0; font-size: 15pt; }
.brand p { margin: 0; font-size: 9.5pt; color: #444; }
.doc { text-align: right; }
.doc h2 { margin: 0; font-size: 18pt; text-transform: uppercase; letter-spacing: 1px; }
.doc p { margin: 2px 0 0; font-size: 10pt; }
.stamp { display: inline-block; margin-top: 6px; border: 2px solid #111; padding: 2px 12px; font-weight: 700; letter-spacing: 2px; transform: rotate(-4deg); }
.meta { display: flex; justify-content: space-between; gap: 24px; margin: 16px 0; }
.meta h3 { margin: 0 0 2px; font-size: 9pt; color: #555; text-transform: uppercase; }
.meta p { margin: 0; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 9.5pt; border-bottom: 1px solid #111; padding: 6px 4px; }
td { padding: 6px 4px; border-bottom: 1px solid #ddd; vertical-align: top; }
.num { text-align: right; white-space: nowrap; }
.totals { margin: 14px 0 0 auto; width: 55%; }
.totals td { border: 0; padding: 3px 4px; }
.totals .grand td { border-top: 1px solid #111; font-weight: 700; font-size: 12pt; }
.notes { margin-top: 18px; font-size: 10pt; }
.notes h3 { margin: 0 0 2px; font-size: 9pt; color: #555; text-transform: uppercase; }
tr { page-break-inside: avoid; }
`;

export function renderDocumentHtml(kind: DocKind, d: DocDetail, header: BusinessHeader): string {
  const head = headerLines(header);
  const logo = decodeLogo(header.logoDataUrl) ? `<img class="logo" src="${header.logoDataUrl}" alt="">` : '';
  const stamp = d.status === 'PAID' ? 'LUNAS' : d.status === 'VOID' ? 'BATAL' : null;
  const rows = d.lines.map((l) => `<tr><td>${esc(l.itemName)}</td><td class="num">${l.quantity}</td><td class="num">${formatIDR(l.unitPrice)}</td><td class="num">${formatIDR(l.subtotal)}</td></tr>`).join('');
  const notes = d.notes && d.notes.trim() ? `<div class="notes"><h3>Catatan</h3><p>${esc(d.notes)}</p></div>` : '';
  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>${esc(TITLE[kind])} ${esc(d.number)}</title><style>${CSS}</style></head>
<body>
<div class="top">
  <div class="brand">${logo}<div><h1>${esc(head.name)}</h1>${head.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>
  <div class="doc"><h2>${esc(TITLE[kind])}</h2><p>${esc(d.number)}</p>${stamp ? `<div class="stamp">${stamp}</div>` : ''}</div>
</div>
<div class="meta">
  <div><h3>${PARTY_LABEL[kind]}</h3><p><strong>${esc(d.partyName)}</strong></p></div>
  <div><h3>Tanggal</h3><p>${formatDateId(d.date)}</p></div>
  <div><h3>Jatuh tempo</h3><p>${formatDateId(d.dueDate)}</p></div>
  <div><h3>Status</h3><p>${STATUS_LABEL[d.status]}</p></div>
</div>
<table><thead><tr><th>Barang / jasa</th><th class="num">Jumlah</th><th class="num">Harga</th><th class="num">Subtotal</th></tr></thead><tbody>${rows}</tbody></table>
<table class="totals">
  <tr><td>Total</td><td class="num">${formatIDR(d.total)}</td></tr>
  <tr><td>Sudah dibayar</td><td class="num">${formatIDR(d.paid)}</td></tr>
  <tr class="grand"><td>Sisa</td><td class="num">${formatIDR(d.outstanding)}</td></tr>
</table>
${notes}
</body></html>`;
}
```

- [ ] **Step 4: Jalankan, pastikan lulus**

Run: `npx vitest run tests/print/document-html.test.ts`
Expected: PASS (semua uji).

- [ ] **Step 5: Commit**

```bash
git add src/main/services/print/document-html.ts tests/print/document-html.test.ts
git commit -m "feat(print): templat HTML invoice dan tagihan pemasok"
```

---

### Task 2: Pencetak dengan window tersembunyi

**Files:**
- Create: `src/main/services/print/document-printer.ts`
- Create: `src/main/services/print/electron-print-window.ts`
- Test: `tests/print/document-printer.test.ts`

**Interfaces:**
- Consumes: tidak ada dari task lain.
- Produces:
  - `interface PrintWindow { loadHtml(html: string): Promise<void>; printToPdf(): Promise<Buffer>; print(): Promise<boolean>; close(): void }` (`print()` resolves `true` bila terkirim, `false` bila pengguna membatalkan, reject bila gagal)
  - `interface PrintWindowDeps { createWindow(): PrintWindow }`
  - `renderPdf(deps: PrintWindowDeps, html: string): Promise<Buffer>`
  - `sendToPrinter(deps: PrintWindowDeps, html: string): Promise<boolean>`
  - `electronPrintDeps(): PrintWindowDeps` (di `electron-print-window.ts`)

- [ ] **Step 1: Tulis uji yang gagal**

Buat `tests/print/document-printer.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { renderPdf, sendToPrinter, type PrintWindow, type PrintWindowDeps } from '@main/services/print/document-printer';

function fake(over: Partial<PrintWindow> = {}) {
  const log: string[] = []; let loaded = ''; let created = 0;
  const deps: PrintWindowDeps = {
    createWindow: () => {
      created += 1;
      return {
        loadHtml: async (h) => { log.push('load'); loaded = h; },
        printToPdf: async () => { log.push('pdf'); return Buffer.from('%PDF'); },
        print: async () => { log.push('print'); return true; },
        close: () => { log.push('close'); },
        ...over
      };
    }
  };
  return { deps, log, loaded: () => loaded, created: () => created };
}

describe('document-printer', () => {
  it('renderPdf memuat HTML, membuat PDF, lalu menutup window', async () => {
    const f = fake();
    expect((await renderPdf(f.deps, '<p>x</p>')).toString()).toBe('%PDF');
    expect(f.loaded()).toBe('<p>x</p>');
    expect(f.log).toEqual(['load', 'pdf', 'close']);
  });
  it('sendToPrinter mengembalikan true bila terkirim dan false bila dibatalkan', async () => {
    expect(await sendToPrinter(fake().deps, 'h')).toBe(true);
    expect(await sendToPrinter(fake({ print: async () => false }).deps, 'h')).toBe(false);
  });
  it('window selalu ditutup saat pencetakan gagal', async () => {
    const f = fake({ printToPdf: async () => { throw new Error('gagal'); } });
    await expect(renderPdf(f.deps, 'h')).rejects.toThrow('gagal');
    expect(f.log.at(-1)).toBe('close');
  });
  it('window ditutup saat pemuatan HTML gagal', async () => {
    const f = fake({ loadHtml: async () => { throw new Error('muat gagal'); } });
    await expect(sendToPrinter(f.deps, 'h')).rejects.toThrow('muat gagal');
    expect(f.log).toEqual(['close']);
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/print/document-printer.test.ts`
Expected: FAIL, "Failed to resolve import ... document-printer".

- [ ] **Step 3: Implementasi**

Buat `src/main/services/print/document-printer.ts`:

```ts
/** Window cetak tersembunyi; implementasi asli ada di electron-print-window.ts. */
export interface PrintWindow {
  loadHtml(html: string): Promise<void>;
  printToPdf(): Promise<Buffer>;
  /** true = terkirim ke printer, false = pengguna membatalkan; reject bila gagal. */
  print(): Promise<boolean>;
  close(): void;
}
export interface PrintWindowDeps { createWindow(): PrintWindow }

async function withWindow<T>(deps: PrintWindowDeps, html: string, run: (w: PrintWindow) => Promise<T>): Promise<T> {
  const w = deps.createWindow();
  try { await w.loadHtml(html); return await run(w); } finally { w.close(); }
}

export const renderPdf = (deps: PrintWindowDeps, html: string): Promise<Buffer> => withWindow(deps, html, (w) => w.printToPdf());
export const sendToPrinter = (deps: PrintWindowDeps, html: string): Promise<boolean> => withWindow(deps, html, (w) => w.print());
```

Buat `src/main/services/print/electron-print-window.ts`:

```ts
import { BrowserWindow } from 'electron';
import type { PrintWindow, PrintWindowDeps } from './document-printer';

/** Adaptor BrowserWindow tersembunyi: tanpa Node, tanpa JavaScript, sandbox aktif. */
export function electronPrintDeps(): PrintWindowDeps {
  return {
    createWindow: (): PrintWindow => {
      const w = new BrowserWindow({
        show: false,
        webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true, javascript: false }
      });
      return {
        loadHtml: (html) => w.loadURL(`data:text/html;charset=utf-8;base64,${Buffer.from(html, 'utf8').toString('base64')}`),
        printToPdf: () => w.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true }),
        print: () => new Promise<boolean>((resolve, reject) => {
          w.webContents.print({ silent: false, printBackground: true }, (ok, reason) => {
            if (ok) resolve(true);
            else if (reason === 'cancelled') resolve(false);
            else reject(new Error(reason || 'Pencetakan gagal'));
          });
        }),
        close: () => { if (!w.isDestroyed()) w.destroy(); }
      };
    }
  };
}
```

- [ ] **Step 4: Jalankan uji dan typecheck**

Run: `npx vitest run tests/print/document-printer.test.ts`
Expected: PASS (4 uji).
Run: `npm run typecheck`
Expected: tanpa galat tipe.

- [ ] **Step 5: Commit**

```bash
git add src/main/services/print/document-printer.ts src/main/services/print/electron-print-window.ts tests/print/document-printer.test.ts
git commit -m "feat(print): pencetak berbasis window tersembunyi"
```

---

### Task 3: Kanal IPC `billing:print`

**Files:**
- Modify: `src/shared/ipc/billing.ts` (tambah kanal di `billingApi`)
- Modify: `src/main/ipc/billing.ipc.ts`
- Modify: `src/main/index.ts` (impor + argumen ke-4 `registerBilling`)
- Test: `tests/billing/print-ipc.test.ts`

**Interfaces:**
- Consumes: `renderDocumentHtml`, `documentFileName` (Task 1); `renderPdf`, `sendToPrinter`, `PrintWindowDeps`, `electronPrintDeps` (Task 2); `s.invoices.get(ctx, id)`, `s.bills.get(ctx, id)`, `s.business.getHeader()` (sudah ada).
- Produces:
  - Kanal `billing:print`: input `{ kind: 'INVOICE' | 'BILL'; id: string; mode: 'pdf' | 'print' }`, output `{ done: boolean; filePath?: string }`. `done: false` berarti pengguna membatalkan.
  - `interface BillingPrintDeps extends PrintWindowDeps { showSaveDialog(defaultName: string): Promise<string | undefined>; writeFile(path: string, data: Buffer): Promise<void> }`
  - `registerBilling(register, s, db, printDeps?: BillingPrintDeps)`: kanal hanya didaftarkan bila `printDeps` ada.

- [ ] **Step 1: Tulis uji yang gagal**

Buat `tests/billing/print-ipc.test.ts`:

```ts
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
  const written: { path: string; data: Buffer }[] = []; const htmls: string[] = []; let windows = 0;
  const printDeps: BillingPrintDeps = {
    showSaveDialog: async (name) => { saved.push(name); return 'savePath' in opts ? opts.savePath : 'C:/out/' + name; },
    writeFile: async (path, data) => { written.push({ path, data }); },
    createWindow: () => { windows += 1; return {
      loadHtml: async (h) => { htmls.push(h); }, printToPdf: async () => Buffer.from('%PDF-fake'),
      print: async () => opts.printed ?? true, close: () => {} }; }
  };
  const saved: string[] = [];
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
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/billing/print-ipc.test.ts`
Expected: FAIL (tipe `BillingPrintDeps` belum ada / kanal belum terdaftar, `handlers.get(...)` undefined).

- [ ] **Step 3: Tambah kanal di skema**

Di `src/shared/ipc/billing.ts`, tepat di bawah `const docType = ...`, tambah:

```ts
const printInput = z.object({ kind: docType, id: z.string(), mode: z.enum(['pdf', 'print']) });
```

Di dalam objek `billingApi`, tambah baris sebelum `'aging:get'`:

```ts
  'billing:print': out<{ done: boolean; filePath?: string }>()(printInput),
```

- [ ] **Step 4: Tambah handler**

Di `src/main/ipc/billing.ipc.ts` ganti bagian impor dan tanda tangan fungsi, lalu tambah handler. Impor tambahan di atas:

```ts
import { documentFileName, renderDocumentHtml } from '../services/print/document-html';
import { renderPdf, sendToPrinter, type PrintWindowDeps } from '../services/print/document-printer';
```

Tambahkan sebelum `export function registerBilling`:

```ts
export interface BillingPrintDeps extends PrintWindowDeps {
  showSaveDialog(defaultName: string): Promise<string | undefined>;
  writeFile(path: string, data: Buffer): Promise<void>;
}
```

Ubah tanda tangan menjadi:

```ts
export function registerBilling(register: Register, s: Services, db: Database.Database, printDeps?: BillingPrintDeps): void {
```

Tambahkan di akhir badan fungsi (sebelum `}` penutup):

```ts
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
```

- [ ] **Step 5: Pasang di `src/main/index.ts`**

Tambah impor (di dekat impor lain):

```ts
import { electronPrintDeps } from './services/print/electron-print-window';
```

Ganti `registerBilling(register, services, db);` menjadi:

```ts
  registerBilling(register, services, db, {
    ...electronPrintDeps(),
    showSaveDialog: async (defaultName) => {
      const r = await dialog.showSaveDialog({ defaultPath: defaultName, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
      return r.canceled ? undefined : r.filePath;
    },
    writeFile: (path, data) => writeFile(path, data)
  });
```

- [ ] **Step 6: Jalankan uji dan typecheck**

Run: `npx vitest run tests/billing tests/print`
Expected: PASS, termasuk uji `tests/billing/ipc.test.ts` yang lama (argumen ke-4 opsional).
Run: `npm run typecheck`
Expected: tanpa galat tipe.

- [ ] **Step 7: Commit**

```bash
git add src/shared/ipc/billing.ts src/main/ipc/billing.ipc.ts src/main/index.ts tests/billing/print-ipc.test.ts
git commit -m "feat(print): kanal IPC billing:print untuk simpan PDF dan cetak"
```

---

### Task 4: Tombol PDF dan Cetak di halaman Tagihan

**Files:**
- Create: `src/renderer/src/components/billing/PrintActions.tsx`
- Modify: `src/renderer/src/pages/BillsPage.tsx` (kolom `action`, baris 41-45)
- Modify: `docs/RELEASE_CHECKLIST.md`, `docs/superpowers/specs/2026-11-04-print-documents-design.md`
- Test: `tests/renderer/print-actions.test.tsx`, tambahan di `tests/renderer/bills-page.test.tsx`

**Interfaces:**
- Consumes: kanal `billing:print` (Task 3) lewat `call` dari `@renderer/lib/api`; `useToast` dari `@renderer/components/shared/Toast`.
- Produces: `PrintActions({ kind, id, number }: { kind: 'INVOICE' | 'BILL'; id: string; number: string })` merender dua tombol: `aria-label="Simpan PDF <number>"` (teks "PDF") dan `aria-label="Cetak <number>"` (teks "Cetak").

Catatan keputusan: spesifikasi menyebut menu dropdown. Tabel (`DataTable`) memotong elemen yang meluber, sehingga menu pada baris terakhir terpotong. Maka dua tombol langsung dipakai; spesifikasi diperbarui di Step 7.

- [ ] **Step 1: Tulis uji komponen yang gagal**

Buat `tests/renderer/print-actions.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrintActions } from '@renderer/components/billing/PrintActions';
import { useToast } from '@renderer/components/shared/Toast';

const mockApi = (res: unknown) => { const invoke = vi.fn(async () => res); (window as any).api = { invoke }; return invoke; };

beforeEach(() => { useToast.getState().hide(); });

describe('PrintActions', () => {
  it('PDF memanggil billing:print mode pdf dan menampilkan toast', async () => {
    const invoke = mockApi({ success: true, data: { done: true, filePath: 'C:/x.pdf' } });
    render(<PrintActions kind="INVOICE" id="1" number="INV-1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Simpan PDF INV-1' }));
    expect(invoke).toHaveBeenCalledWith('billing:print', { kind: 'INVOICE', id: '1', mode: 'pdf' });
    await vi.waitFor(() => expect(useToast.getState().message).toBe('PDF tersimpan'));
  });
  it('Cetak memanggil mode print dan menampilkan toast', async () => {
    const invoke = mockApi({ success: true, data: { done: true } });
    render(<PrintActions kind="BILL" id="9" number="BIL-9" />);
    await userEvent.click(screen.getByRole('button', { name: 'Cetak BIL-9' }));
    expect(invoke).toHaveBeenCalledWith('billing:print', { kind: 'BILL', id: '9', mode: 'print' });
    await vi.waitFor(() => expect(useToast.getState().message).toBe('Dikirim ke printer'));
  });
  it('dibatalkan: tanpa toast', async () => {
    const invoke = mockApi({ success: true, data: { done: false } });
    render(<PrintActions kind="INVOICE" id="1" number="INV-1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Simpan PDF INV-1' }));
    await vi.waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(useToast.getState().message).toBeNull();
  });
  it('gagal: toast galat yang jelas', async () => {
    mockApi({ success: false, error: { code: 'INTERNAL', message: 'Printer tidak ditemukan' } });
    render(<PrintActions kind="INVOICE" id="1" number="INV-1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Cetak INV-1' }));
    await vi.waitFor(() => expect(useToast.getState().message).toBe('Gagal mencetak: Printer tidak ditemukan'));
  });
});
```

Tambahkan di `tests/renderer/bills-page.test.tsx`, di dalam `describe('BillsPage', ...)` setelah uji terakhir:

```tsx
  it('tiap baris punya tombol PDF dan Cetak', async () => {
    render(<BillsPage />);
    await screen.findByText('Bu Ani');
    expect(screen.getByRole('button', { name: 'Simpan PDF INV-1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cetak INV-1' })).toBeInTheDocument();
  });
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run tests/renderer/print-actions.test.tsx tests/renderer/bills-page.test.tsx`
Expected: FAIL (`PrintActions` belum ada; uji baru di bills-page gagal).

- [ ] **Step 3: Implementasi komponen**

Buat `src/renderer/src/components/billing/PrintActions.tsx`:

```tsx
import { useState } from 'react';
import type { DocKind } from '@main/services/billing/shared';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';

const btn = 'rounded-md border border-line px-3 py-1 text-sm font-semibold hover:border-fg disabled:opacity-50';

export function PrintActions({ kind, id, number }: { kind: DocKind; id: string; number: string }) {
  const [busy, setBusy] = useState(false);
  async function run(mode: 'pdf' | 'print') {
    setBusy(true);
    try {
      const r = await call('billing:print', { kind, id, mode });
      if (r.done) useToast.getState().show(mode === 'pdf' ? 'PDF tersimpan' : 'Dikirim ke printer');
    } catch (e) {
      useToast.getState().show(`Gagal mencetak: ${(e as Error).message}`);
    } finally { setBusy(false); }
  }
  return (
    <>
      <button type="button" disabled={busy} aria-label={`Simpan PDF ${number}`} onClick={() => void run('pdf')} className={btn}>PDF</button>
      <button type="button" disabled={busy} aria-label={`Cetak ${number}`} onClick={() => void run('print')} className={btn}>Cetak</button>
    </>
  );
}
```

- [ ] **Step 4: Pasang di BillsPage**

Di `src/renderer/src/pages/BillsPage.tsx` tambah impor:

```tsx
import { PrintActions } from '@renderer/components/billing/PrintActions';
```

Ganti kolom `action` (seluruh objek, saat ini baris 41-45) dengan:

```tsx
    { key: 'action', header: 'Aksi', width: '330px', cell: (r) => (
      <div className="flex items-center gap-2">
        {isOpen(r) ? <button type="button" onClick={() => setPayDoc({ id: r.id, type: isInvoice ? 'INVOICE' : 'BILL', number: r.number, partyName: r.partyName, outstanding: r.outstanding })}
          className="rounded-md bg-primary px-3 py-1 text-sm font-semibold text-on-primary hover:bg-primary-hover">{isInvoice ? 'Tandai Lunas' : 'Bayar Sekarang'}</button> : null}
        <PrintActions kind={isInvoice ? 'INVOICE' : 'BILL'} id={r.id} number={r.number} />
      </div>) }
```

- [ ] **Step 5: Jalankan uji dan typecheck**

Run: `npx vitest run tests/renderer`
Expected: PASS, termasuk uji `bills-page` yang lama.
Run: `npm run typecheck`
Expected: tanpa galat tipe.

- [ ] **Step 6: Dokumentasi**

Di `docs/RELEASE_CHECKLIST.md`, tambah satu baris tepat di bawah baris "Ekspor laporan":

```
| ☐ | Cetak invoice | Tagihan → Tagihan ke pelanggan → PDF lalu Cetak pada satu baris; ulangi di tab Tagihan dari pemasok | PDF terbuka dengan kop, item, total benar; dialog printer muncul dan kertas keluar; batal di dialog tidak menampilkan notifikasi | |
```

Di spesifikasi, bagian **Komponen**, ganti butir "Renderer" menjadi:

```
- Renderer: dua tombol "PDF" dan "Cetak" di kolom Aksi tiap baris halaman Tagihan (invoice dan tagihan pemasok). Menu dropdown ditolak karena `DataTable` memotong elemen yang meluber pada baris terakhir.
```

- [ ] **Step 7: Verifikasi manual di aplikasi**

Run: `npm run dev`
Buka Tagihan, klik **PDF** pada satu baris lalu simpan; buka PDF dan periksa kop, item, total, tanda LUNAS/BATAL pada dokumen terkait. Klik **Cetak**; dialog printer muncul. Ulangi di tab "Tagihan dari pemasok". Catat hasilnya; bila ada tata letak yang pecah, perbaiki CSS di `document-html.ts`.

- [ ] **Step 8: Commit**

```bash
git add src/renderer/src/components/billing/PrintActions.tsx src/renderer/src/pages/BillsPage.tsx tests/renderer/print-actions.test.tsx tests/renderer/bills-page.test.tsx docs/RELEASE_CHECKLIST.md docs/superpowers/specs/2026-11-04-print-documents-design.md
git commit -m "feat(print): tombol PDF dan Cetak di halaman Tagihan"
```

---

## Self-Review

- **Spesifikasi tercakup:** templat murni dan escape (Task 1); window tersembunyi `sandbox`/tanpa JS, `printToPDF`, `print()`, `finally` menutup window, deps disuntik (Task 2); IPC `billing:print` hanya saat terbuka, nama berkas bawaan, dialog simpan, `NOT_FOUND` dari `getDoc` (Task 3); UI tombol, toast sukses/batal/galat (Task 4); kop dari profil brand aktif otomatis lewat `s.business.getHeader()`; pengujian sesuai butir spesifikasi. Penyimpangan tunggal (menu jadi dua tombol) tercatat di Task 4 dan memperbarui spesifikasi.
- **Pemindaian placeholder:** tidak ada TBD/TODO; semua langkah kode memuat kode lengkap.
- **Konsistensi tipe:** `PrintWindow.print(): Promise<boolean>` (Task 2) dipakai `sendToPrinter` dan `{ done }` (Task 3); `BillingPrintDeps extends PrintWindowDeps` memuat `createWindow` yang dipenuhi `electronPrintDeps()` lewat spread; nama berkas `documentFileName(kind, number)` identik di Task 1 dan Task 3; `PrintActions` props `{ kind, id, number }` identik di komponen, uji, dan BillsPage.
