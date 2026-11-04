import { describe, expect, it } from 'vitest';
import { computeStatus, priceLines, sumByAccount } from '@main/services/billing/shared';
import { expectCode } from '../helpers/expect-code';

describe('computeStatus', () => {
  const due = '2026-02-01';
  it('UNPAID, PARTIALLY_PAID, PAID, OVERDUE', () => {
    expect(computeStatus(5_000_000, 0, due, '2026-01-15')).toBe('UNPAID');
    expect(computeStatus(5_000_000, 2_000_000, due, '2026-01-15')).toBe('PARTIALLY_PAID');
    expect(computeStatus(5_000_000, 5_000_000, due, '2026-03-01')).toBe('PAID');
    expect(computeStatus(5_000_000, 0, due, '2026-02-02')).toBe('OVERDUE');
    expect(computeStatus(5_000_000, 2_000_000, due, '2026-02-02')).toBe('OVERDUE');
    expect(computeStatus(5_000_000, 0, due, '2026-02-01')).toBe('UNPAID');
  });
});
describe('priceLines', () => {
  it('menghitung subtotal dan total', () => {
    const r = priceLines([{ accountId: 'a', itemName: 'X', quantity: 3, unitPrice: 1_000_000 }, { accountId: 'b', itemName: 'Y', quantity: 1, unitPrice: 2_000_000 }]);
    expect(r.total).toBe(5_000_000);
    expect(r.lines.map((l) => l.subtotal)).toEqual([3_000_000, 2_000_000]);
  });
  it('menolak qty 0, harga pecahan, dan total nol', () => {
    expectCode(() => priceLines([{ accountId: 'a', itemName: 'X', quantity: 0, unitPrice: 5 }]), 'INVALID_AMOUNT');
    expectCode(() => priceLines([{ accountId: 'a', itemName: 'X', quantity: 1, unitPrice: 5.5 }]), 'INVALID_AMOUNT');
    expectCode(() => priceLines([{ accountId: 'a', itemName: 'X', quantity: 1, unitPrice: 0 }]), 'INVALID_AMOUNT');
  });
});
describe('sumByAccount', () => {
  it('menggabungkan akun yang sama', () => {
    expect(sumByAccount([{ accountId: 'a', subtotal: 1 }, { accountId: 'b', subtotal: 2 }, { accountId: 'a', subtotal: 3 }]))
      .toEqual([{ accountId: 'a', amount: 4 }, { accountId: 'b', amount: 2 }]);
  });
});
