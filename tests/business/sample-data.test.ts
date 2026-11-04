import { describe, expect, it } from 'vitest';
import { createServices } from '@main/services/container';
import { SampleDataService } from '@main/services/sample-data.service';
import { createTestDb } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

const TODAY = '2026-11-04';

describe('SampleDataService', () => {
  it('mengisi data lengkap, neraca seimbang, dan semua modul terisi', () => {
    const db = createTestDb(); const s = createServices(db);
    const r = new SampleDataService(db, s).load(TODAY);
    expect(r.transactions).toBeGreaterThan(150);
    const ctx = { businessId: s.business.getProfile()!.id, userId: null };
    expect(s.business.getProfile()).toMatchObject({ name: 'Toko Berkah Sejahtera', isSetupCompleted: true });
    expect(s.financial.list(ctx)).toHaveLength(4);
    expect(s.invoices.list(ctx).length).toBe(6); expect(s.bills.list(ctx).length).toBe(4);
    expect(s.assets.list(ctx).length).toBe(4); expect(s.budget.getBudgetVsActual(ctx, '2026-11').length).toBeGreaterThan(0);
    const bs = s.balanceSheet.getBalanceSheet(ctx, TODAY); expect(bs.balanced).toBe(true);
    const sum = s.dashboard.getSummary(ctx, 'bulan', TODAY);
    expect(sum.income).toBeGreaterThan(0); expect(sum.attention.length).toBeGreaterThan(0); expect(sum.cash.total).toBeGreaterThan(0);
    expect(s.transactions.list(ctx, { status: 'REVERSED' }).total).toBe(1);
  });
  it('menolak bila usaha sudah ada', () => {
    const db = createTestDb(); const s = createServices(db); const svc = new SampleDataService(db, s);
    svc.load(TODAY);
    expectCode(() => svc.load(TODAY), 'BUSINESS_EXISTS');
  });
});
