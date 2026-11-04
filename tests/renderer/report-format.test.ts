import { describe, expect, it } from 'vitest';
import { formatAmountCell, periodLabel } from '@renderer/lib/report-format';

describe('report-format', () => {
  it('formatAmountCell', () => {
    expect(formatAmountCell(4_050_000).replace(/\s/g, ' ')).toBe('Rp 4.050.000');
    expect(formatAmountCell(-500_000).replace(/\s/g, ' ')).toBe('(Rp 500.000)');
    expect(formatAmountCell(0).replace(/\s/g, ' ')).toBe('Rp 0');
  });
  it('periodLabel', () => {
    expect(periodLabel('2026-11-04', '2026-11-04')).toBe('4 Nov 2026');
    expect(periodLabel('2026-11-01', '2026-11-30')).toBe('November 2026');
    expect(periodLabel('2026-01-01', '2026-03-31')).toBe('1 Jan 2026 – 31 Mar 2026');
  });
});
