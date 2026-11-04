import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { toPdf } from '@main/services/export/pdf.exporter';
import type { ExportTable } from '@main/services/export/table';

const H = { name: 'Toko Berkah', address: 'Jl. Merdeka 1', phone: '0812-3456', email: null, logoDataUrl: null as string | null };
const base = (n: number, header = H): ExportTable => ({ title: 'Laporan Untung Rugi', header, periodLabel: '1 Jan 2026 - 31 Jan 2026',
  columns: [{ header: 'Keterangan', width: 300 }, { header: 'Jumlah', width: 150, money: true }],
  rows: Array.from({ length: n }, (_, i) => ({ cells: [`Baris ${i}`, 1_000 * i], kind: 'line' as const })) });
const pages = (buf: Buffer) => (buf.toString('latin1').match(/\/Type \/Page(?![s\w])/g) ?? []).length;
const makeLogo = async () => 'data:image/png;base64,' + (await sharp({ create: { width: 8, height: 8, channels: 3, background: '#0F172A' } }).png().toBuffer()).toString('base64');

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
  it('logo ditanam sebagai gambar; tanpa logo tidak ada gambar', async () => {
    const withLogo = await toPdf(base(5, { ...H, logoDataUrl: await makeLogo() }));
    expect(withLogo.toString('latin1')).toContain('/Subtype /Image');
    expect(withLogo.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await toPdf(base(5))).toString('latin1')).not.toContain('/Subtype /Image');
  });
  it('logo rusak tidak menggagalkan ekspor', async () => {
    const buf = await toPdf(base(5, { ...H, logoDataUrl: 'data:image/png;base64,AAAA' }));
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
