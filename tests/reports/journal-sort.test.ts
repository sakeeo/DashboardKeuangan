import { describe, expect, it } from 'vitest';
import { JournalQueryService } from '@main/services/reporting/journal-query.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makePoster } from '../helpers/post';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const post = makePoster(db, ctx, acc);
  post('2026-01-05', [['1102', 500_000, 0], ['4101', 0, 500_000]]);
  post('2026-01-10', [['6301', 200_000, 0], ['1102', 0, 200_000]]);
  post('2026-01-12', [['6501', 100_000, 0], ['1502', 0, 100_000]]);
  return { ctx, svc: new JournalQueryService(db) };
}

describe('JournalQueryService.list sort', () => {
  it('total asc dan desc', () => {
    const { ctx, svc } = setup();
    expect(svc.list(ctx, { sort: { key: 'total', dir: 'asc' } }).rows.map((r) => r.total)).toEqual([100_000, 200_000, 500_000]);
    expect(svc.list(ctx, { sort: { key: 'total', dir: 'desc' } }).rows.map((r) => r.total)).toEqual([500_000, 200_000, 100_000]);
  });
  it('date asc; bawaan tanggal turun', () => {
    const { ctx, svc } = setup();
    expect(svc.list(ctx, { sort: { key: 'date', dir: 'asc' } }).rows.map((r) => r.date)).toEqual(['2026-01-05', '2026-01-10', '2026-01-12']);
    expect(svc.list(ctx).rows.map((r) => r.date)).toEqual(['2026-01-12', '2026-01-10', '2026-01-05']);
  });
});
