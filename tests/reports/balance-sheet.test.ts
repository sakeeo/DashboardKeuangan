import { describe, expect, it } from 'vitest';
import { BalanceSheetService } from '@main/services/reporting/balance-sheet.service';
import { ReversalService } from '@main/services/accounting/reversal.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
  post('2026-01-02', [['1201', 20_000_000, 0], ['3101', 0, 20_000_000]]);
  post('2026-01-05', [['1102', 5_000_000, 0], ['4101', 0, 5_000_000]]);
  post('2026-01-06', [['1301', 3_000_000, 0], ['4201', 0, 3_000_000]]);
  post('2026-01-08', [['6301', 1_000_000, 0], ['1102', 0, 1_000_000]]);
  post('2026-01-09', [['1501', 12_000_000, 0], ['1201', 0, 12_000_000]]);
  post('2026-01-20', [['3201', 500_000, 0], ['1102', 0, 500_000]]);
  post('2026-01-22', [['2101', 0, 2_000_000], ['5101', 2_000_000, 0]]);
  post('2026-01-31', [['6501', 1_000_000, 0], ['1502', 0, 1_000_000]]);
  return { db, ctx, acc, post, svc: new BalanceSheetService(db) };
}

describe('BalanceSheetService', () => {
  it('INV-4: Aset = Liabilitas + Ekuitas pada 31 Jan 2026', () => {
    const { ctx, svc } = setup(); const r = svc.getBalanceSheet(ctx, '2026-01-31');
    expect(r.currentAssets.total).toBe(14_500_000);
    expect(r.fixedAssets.total).toBe(11_000_000);
    expect(r.totalAssets).toBe(25_500_000);
    expect(r.totalLiabilities).toBe(2_000_000);
    expect(r.totalEquity).toBe(23_500_000);
    expect(r.balanced).toBe(true);
  });
  it('rincian ekuitas memuat modal, prive negatif, dan laba tahun berjalan', () => {
    const { ctx, svc } = setup();
    const lines = svc.getBalanceSheet(ctx, '2026-01-31').equity.lines.map((l) => [l.name, l.amount]);
    expect(lines).toContainEqual(['Modal Pemilik', 20_000_000]);
    expect(lines).toContainEqual(['Penarikan Pribadi (Prive)', -500_000]);
    expect(lines).toContainEqual(['Laba tahun berjalan', 4_000_000]);
  });
  it('seimbang pada tanggal-tanggal lain dan setelah pembalikan', () => {
    const { db, ctx, post, svc } = setup();
    expect(svc.getBalanceSheet(ctx, '2026-01-04')).toMatchObject({ totalAssets: 20_000_000, totalEquity: 20_000_000, balanced: true });
    const j = post('2026-02-03', [['1102', 100_000, 0], ['4101', 0, 100_000]]);
    new ReversalService(db).reverseJournalEntry(ctx, j.id, 'salah', '2026-02-04');
    expect(svc.getBalanceSheet(ctx, '2026-02-28').balanced).toBe(true);
    expect(svc.getBalanceSheet(ctx, '2026-02-28').totalAssets).toBe(25_500_000);
  });
  it('liabilitas jangka panjang (22xx) dipisah dari lancar', () => {
    const { ctx, post, svc } = setup();
    post('2026-02-01', [['1201', 1_000_000, 0], ['2201', 0, 1_000_000]]);
    const r = svc.getBalanceSheet(ctx, '2026-02-28');
    expect(r.longTermLiabilities.total).toBe(1_000_000);
    expect(r.currentLiabilities.total).toBe(2_000_000);
    expect(r.balanced).toBe(true);
  });
});
