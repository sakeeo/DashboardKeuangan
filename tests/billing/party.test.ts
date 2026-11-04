import { describe, expect, it } from 'vitest';
import { PartyService } from '@main/services/party.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx } = makeBusiness(db); const svc = new PartyService(db);
  const ani = svc.create(ctx, { name: 'Bu Ani', partyType: 'CUSTOMER' });
  const sumber = svc.create(ctx, { name: 'PT Sumber Makmur', partyType: 'VENDOR' });
  const budi = svc.create(ctx, { name: 'Pak Budi', partyType: 'BOTH' });
  return { db, ctx, svc, ani, sumber, budi };
}
const names = (rows: { name: string }[]) => rows.map((r) => r.name).sort();

describe('PartyService', () => {
  it('list per peran: CUSTOMER memuat BOTH, VENDOR memuat BOTH', () => {
    const { ctx, svc } = setup();
    expect(names(svc.list(ctx, { role: 'CUSTOMER' }))).toEqual(['Bu Ani', 'Pak Budi']);
    expect(names(svc.list(ctx, { role: 'VENDOR' }))).toEqual(['PT Sumber Makmur', 'Pak Budi']);
    expect(svc.list(ctx)).toHaveLength(3);
  });
  it('pencarian nama tidak peka huruf besar/kecil', () => {
    const { ctx, svc } = setup();
    expect(names(svc.list(ctx, { q: 'sumber' }))).toEqual(['PT Sumber Makmur']);
  });
  it('update mengubah telepon', () => {
    const { ctx, svc, ani } = setup();
    expect(svc.update(ctx, ani.id, { phone: '0812' }).phone).toBe('0812');
  });
  it('deactivate ditolak bila ada faktur belum lunas, selain itu menyembunyikan dari list', () => {
    const { db, ctx, svc, ani, sumber } = setup();
    db.prepare(`INSERT INTO invoices (id, business_id, party_id, invoice_number, invoice_date, due_date, total_amount, paid_amount, status)
      VALUES ('i1', ?, ?, 'INV-X-1', '2026-01-01', '2026-02-01', 1000, 0, 'UNPAID')`).run(ctx.businessId, ani.id);
    expectCode(() => svc.deactivate(ctx, ani.id), 'HAS_OUTSTANDING_BALANCE');
    svc.deactivate(ctx, sumber.id);
    expect(svc.list(ctx).some((p) => p.id === sumber.id)).toBe(false);
    expect(svc.list(ctx, { includeInactive: true }).some((p) => p.id === sumber.id)).toBe(true);
  });
});
