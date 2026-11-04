import { describe, expect, it } from 'vitest';
import { computeOpening } from '@renderer/lib/onboarding';

describe('computeOpening', () => {
  it('menurunkan modal awal = aset - utang dan dinyatakan ok', () => {
    const r = computeOpening({ assets: [{ accountId: 'a', amount: 5_000_000 }, { accountId: 'b', amount: 20_000_000 }], liabilities: [{ accountId: 'c', amount: 3_000_000 }] });
    expect(r).toEqual({ assetTotal: 25_000_000, liabilityTotal: 3_000_000, equity: 22_000_000, diff: 0, ok: true });
  });
  it('tidak ok bila utang melebihi aset (modal <= 0)', () => {
    expect(computeOpening({ assets: [{ accountId: 'a', amount: 1_000 }], liabilities: [{ accountId: 'c', amount: 2_000 }] }).ok).toBe(false);
  });
  it('override ekuitas yang tidak pas menghasilkan diff dan tidak ok', () => {
    const r = computeOpening({ assets: [{ accountId: 'a', amount: 10_000 }], liabilities: [], equityOverride: 9_000 });
    expect(r).toMatchObject({ diff: 1_000, ok: false });
  });
});
