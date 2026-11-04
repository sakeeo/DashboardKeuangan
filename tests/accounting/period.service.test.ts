import { describe, expect, it } from 'vitest';
import { PeriodService } from '@main/services/accounting/period.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

describe('PeriodService', () => {
  it('ensurePeriod membuat periode OPEN dengan rentang bulan benar dan idempoten', () => {
    const db = createTestDb(); const { ctx } = makeBusiness(db); const svc = new PeriodService(db);
    const p = svc.ensurePeriod(ctx, '2026-02-15');
    expect(p).toMatchObject({ periodKey: '2026-02', startDate: '2026-02-01', endDate: '2026-02-28', status: 'OPEN' });
    expect(svc.ensurePeriod(ctx, '2026-02-01').id).toBe(p.id);
  });
  it('lock dan unlock mengubah isLocked dan mencatat audit', () => {
    const db = createTestDb(); const { ctx } = makeBusiness(db); const svc = new PeriodService(db);
    svc.lock(ctx, '2026-03');
    expect(svc.isLocked(ctx, '2026-03-20')).toBe(true);
    expect(svc.isLocked(ctx, '2026-04-01')).toBe(false);
    svc.lock(ctx, '2026-03'); // idempoten
    svc.unlock(ctx, '2026-03');
    expect(svc.isLocked(ctx, '2026-03-20')).toBe(false);
    const actions = db.prepare("SELECT action FROM audit_logs WHERE entity_type='PERIOD' ORDER BY rowid").pluck().all();
    expect(actions).toEqual(['LOCK_PERIOD', 'UNLOCK_PERIOD']);
  });
  it('menolak format tanggal tidak valid', () => {
    const db = createTestDb(); const { ctx } = makeBusiness(db);
    expectCode(() => new PeriodService(db).ensurePeriod(ctx, '2026-13-40'), 'VALIDATION_ERROR');
  });
});
