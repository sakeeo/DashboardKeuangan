import ExcelJS from 'exceljs';
import { APP_NAME, CREDIT } from '@shared/brand';
import { decodeLogo, headerLines } from './header';
import type { ExportTable } from './table';

const MONEY_FMT = '#,##0;[Red]-#,##0';
const HEADER_ROW = 7;

function colLetter(index: number): string {
  let n = index + 1; let s = '';
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

export async function toXlsx(table: ExportTable): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = `${APP_NAME} ${CREDIT}`;
  const ws = wb.addWorksheet(table.title.replace(/[\\/*?:[\]]/g, '').slice(0, 31) || 'Laporan');

  // Kop: baris 1–3 (logo di A1 bila ada, teks mulai kolom B), judul baris 4, periode baris 5.
  const { name, lines } = headerLines(table.header);
  let textCol = 'A';
  try {
    const logo = decodeLogo(table.header.logoDataUrl);
    if (logo) {
      const id = wb.addImage({ buffer: logo.buffer as never, extension: logo.extension });
      ws.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 60, height: 60 } });
      textCol = 'B';
    }
  } catch { textCol = 'A'; }
  for (const r of [1, 2, 3]) ws.getRow(r).height = 20;
  ws.getCell(`${textCol}1`).value = name; ws.getCell(`${textCol}1`).font = { bold: true, size: 14 };
  lines.slice(0, 2).forEach((l, i) => { ws.getCell(`${textCol}${i + 2}`).value = l; ws.getCell(`${textCol}${i + 2}`).font = { color: { argb: 'FF475569' } }; });
  ws.getCell('A4').value = table.title; ws.getCell('A4').font = { bold: true, size: 12 };
  ws.getCell('A5').value = table.periodLabel; ws.getCell('A5').font = { color: { argb: 'FF64748B' } };

  table.columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = Math.max(10, Math.round((c.width ?? 100) / 5));
    const cell = ws.getCell(HEADER_ROW, i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.alignment = { horizontal: c.money ? 'right' : 'left' };
  });

  const rowOf = new Map<string, number>();
  table.rows.forEach((r, i) => { if (r.key) rowOf.set(r.key, HEADER_ROW + 1 + i); });

  table.rows.forEach((r, i) => {
    const rowNum = HEADER_ROW + 1 + i;
    r.cells.forEach((v, ci) => {
      const cell = ws.getCell(rowNum, ci + 1);
      const col = table.columns[ci];
      if (r.formula && r.formula.col === ci && typeof v === 'number') {
        const expr = r.formula.expr.replace(/\{([^}]+)\}/g, (_, k: string) => {
          const target = rowOf.get(k);
          if (!target) throw new Error(`Kunci rumus tidak ditemukan: ${k}`);
          return `${colLetter(ci)}${target}`;
        });
        cell.value = { formula: expr, result: v };
      } else if (v !== null) {
        cell.value = v;
      }
      if (col?.money && typeof v === 'number') { cell.numFmt = MONEY_FMT; cell.alignment = { horizontal: 'right' }; }
      if (r.kind === 'section') { cell.font = { bold: true }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }; }
      if (r.kind === 'total') { cell.font = { bold: true }; cell.border = { top: { style: 'thin' } }; }
    });
  });

  ws.views = [{ state: 'frozen', ySplit: HEADER_ROW }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
