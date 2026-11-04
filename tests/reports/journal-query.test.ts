import { describe, expect, it } from 'vitest';
import { JournalQueryService } from '@main/services/reporting/journal-query.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
  const a = post('2026-01-05', [['1102', 500_000, 0], ['4101', 0, 500_000]]);
  post('2026-01-10', [['6301', 200_000, 0], ['1102', 0, 200_000]]);
  post('2026-01-12', [['6501', 100_000, 0], ['1502', 0, 100_000]]);
  return { ctx, a, svc: new JournalQueryService(db) };
}

describe('JournalQueryService', () => {
  it('list mengurut tanggal desc dengan total = jumlah debit', () => {
    const { ctx, svc } = setup(); const { rows, total } = svc.list(ctx);
    expect(total).toBe(3);
    expect(rows.map((r) => r.date)).toEqual(['2026-01-12', '2026-01-10', '2026-01-05']);
    expect(rows.map((r) => r.total)).toEqual([100_000, 200_000, 500_000]);
  });
  it('q mencocokkan deskripsi dan nomor; limit/offset memaginasi', () => {
    const { ctx, svc } = setup();
    expect(svc.list(ctx, { q: 'JRN-202601-0001' }).rows).toHaveLength(1);
    expect(svc.list(ctx, { limit: 2, offset: 2 }).rows).toHaveLength(1);
    expect(svc.list(ctx, { from: '2026-01-10', to: '2026-01-10' }).rows).toHaveLength(1);
  });
  it('getLines mengembalikan baris dengan kode+nama akun', () => {
    const { ctx, a, svc } = setup();
    expect(svc.getLines(ctx, a.id)).toEqual([
      { code: '1102', name: 'Kas Operasional / Toko', debit: 500_000, credit: 0 },
      { code: '4101', name: 'Pendapatan Penjualan Barang', debit: 0, credit: 500_000 }]);
  });
});
