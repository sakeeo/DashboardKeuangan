import { describe, expect, it } from 'vitest';
import { describeDue, statusLabel, validatePayment } from '@renderer/lib/billing';

describe('billing lib', () => {
  it('describeDue', () => {
    expect(describeDue('2026-03-10', '2026-03-15')).toBe('Terlambat 5 hari');
    expect(describeDue('2026-03-15', '2026-03-15')).toBe('Jatuh tempo hari ini');
    expect(describeDue('2026-03-18', '2026-03-15')).toBe('Jatuh tempo 3 hari lagi');
  });
  it('statusLabel', () => { expect(statusLabel('PARTIALLY_PAID')).toBe('Dibayar sebagian'); expect(statusLabel('VOID')).toBe('Dibatalkan'); });
  it('validatePayment', () => {
    expect(validatePayment(0, 100)).toBe('Isi jumlah uang lebih dari 0.');
    expect(validatePayment(101, 100)).toBe('Jumlah melebihi sisa tagihan.');
    expect(validatePayment(100, 100)).toBeNull();
  });
});
