import PDFDocument from 'pdfkit';
import { APP_NAME, CREDIT } from '@shared/brand';
import { formatIDR } from '@shared/money';
import { decodeLogo, headerLines } from './header';
import type { ExportTable } from './table';

const PAGE_H = 841.89;
const MARGIN = 40;
const ROW_H = 18;
const NAVY = '#0F172A';

export async function toPdf(table: ExportTable): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: true, info: { Title: table.title, Author: `${APP_NAME} ${CREDIT}` } });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const usable = doc.page.width - MARGIN * 2;
  const total = table.columns.reduce((s, c) => s + (c.width ?? 100), 0);
  const widths = table.columns.map((c) => ((c.width ?? 100) / total) * usable);
  const fmt = (v: string | number | null, money?: boolean): string =>
    v === null ? '' : typeof v === 'number' ? (money ? formatIDR(v, { accountingFormat: true }).replace(/ /g, ' ') : String(v)) : v;

  const cell = (text: string, x: number, y: number, w: number, align: 'left' | 'right', bold = false, color = '#0F172A') => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(color)
      .text(text, x + 4, y + 5, { width: w - 8, align, lineBreak: false, ellipsis: true });
  };
  const headerRow = (y: number) => {
    doc.rect(MARGIN, y, usable, ROW_H).fill(NAVY);
    let x = MARGIN;
    table.columns.forEach((c, i) => { cell(c.header, x, y, widths[i], c.money ? 'right' : 'left', true, '#FFFFFF'); x += widths[i]; });
    return y + ROW_H;
  };

  const { name, lines } = headerLines(table.header);
  let textX = MARGIN;
  try {
    const logo = decodeLogo(table.header.logoDataUrl);
    if (logo) { doc.image(logo.buffer, MARGIN, MARGIN, { fit: [56, 56] }); textX = MARGIN + 68; }
  } catch { textX = MARGIN; }
  doc.font('Helvetica-Bold').fontSize(14).fillColor(NAVY).text(name, textX, MARGIN, { width: usable - (textX - MARGIN) });
  for (const l of lines) doc.font('Helvetica').fontSize(9).fillColor('#475569').text(l, textX, doc.y, { width: usable - (textX - MARGIN) });
  const headEnd = Math.max(doc.y, textX > MARGIN ? MARGIN + 56 : 0) + 6;
  doc.moveTo(MARGIN, headEnd).lineTo(MARGIN + usable, headEnd).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
  doc.font('Helvetica-Bold').fontSize(12).fillColor(NAVY).text(table.title, MARGIN, headEnd + 8);
  doc.font('Helvetica').fontSize(10).fillColor('#64748B').text(table.periodLabel, MARGIN, doc.y);
  let y = headerRow(doc.y + 12);

  for (const r of table.rows) {
    if (y > PAGE_H - 70) { doc.addPage(); y = headerRow(MARGIN); }
    if (r.kind === 'section') doc.rect(MARGIN, y, usable, ROW_H).fill('#F1F5F9');
    if (r.kind === 'total') doc.moveTo(MARGIN, y).lineTo(MARGIN + usable, y).strokeColor('#94A3B8').lineWidth(0.5).stroke();
    let x = MARGIN;
    r.cells.forEach((v, i) => { cell(fmt(v, table.columns[i]?.money), x, y, widths[i], table.columns[i]?.money ? 'right' : 'left', r.kind !== 'line'); x += widths[i]; });
    y += ROW_H;
  }

  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor('#64748B')
      .text(`Dibuat dengan ${APP_NAME} ${CREDIT} · Halaman ${i + 1} dari ${range.count}`, MARGIN, PAGE_H - 30, { width: usable, align: 'center', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }

  doc.end();
  return done;
}
