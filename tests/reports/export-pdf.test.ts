import { describe, expect, it } from 'vitest';
import { toPdf } from '@main/services/export/pdf.exporter';
import type { ExportTable } from '@main/services/export/table';

const base = (n: number): ExportTable => ({ title: 'Laporan Untung Rugi', businessName: 'Toko Berkah', periodLabel: '1 Jan 2026 - 31 Jan 2026',
  columns: [{ header: 'Keterangan', width: 300 }, { header: 'Jumlah', width: 150, money: true }],
  rows: Array.from({ length: n }, (_, i) => ({ cells: [`Baris ${i}`, 1_000 * i], kind: 'line' as const })) });
const pages = (buf: Buffer) => (buf.toString('latin1').match(/\/Type \/Page(?![s\w])/g) ?? []).length;

describe('toPdf', () => {
  it('menghasilkan PDF valid satu halaman untuk tabel kecil', async () => {
    const buf = await toPdf(base(5));
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(1500);
    expect(pages(buf)).toBe(1);
  });
  it('memecah tabel panjang ke beberapa halaman', async () => {
    expect(pages(await toPdf(base(200)))).toBeGreaterThanOrEqual(3);
  });
});
