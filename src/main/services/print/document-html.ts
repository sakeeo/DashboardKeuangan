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
