import { describe, expect, it } from 'vitest';
import { addDays, fiscalYearOf, fiscalYearRange, presetRange, previousRange } from '@shared/period';

describe('period', () => {
  it('addDays melewati batas bulan dan tahun', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('fiscalYearRange dan fiscalYearOf', () => {
    expect(fiscalYearRange(2026, 1)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(fiscalYearRange(2026, 7)).toEqual({ from: '2026-07-01', to: '2027-06-30' });
    expect(fiscalYearOf('2027-03', 7)).toBe(2026);
    expect(fiscalYearOf('2026-11-04', 7)).toBe(2026);
    expect(fiscalYearOf('2026-11-04', 1)).toBe(2026);
  });
  it('presetRange untuk 2026-11-04 (Rabu)', () => {
    expect(presetRange('hari', '2026-11-04', 1)).toEqual({ from: '2026-11-04', to: '2026-11-04' });
    expect(presetRange('minggu', '2026-11-04', 1)).toEqual({ from: '2026-11-02', to: '2026-11-08' });
    expect(presetRange('bulan', '2026-11-04', 1)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(presetRange('bulan-lalu', '2026-11-04', 1)).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(presetRange('tahun', '2026-11-04', 1)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(presetRange('tahun', '2026-11-04', 7)).toEqual({ from: '2026-07-01', to: '2027-06-30' });
    expect(presetRange('tahun', '2026-03-10', 7)).toEqual({ from: '2025-07-01', to: '2026-06-30' });
    expect(presetRange('tahun-lalu', '2026-11-04', 7)).toEqual({ from: '2025-07-01', to: '2026-06-30' });
  });
  it('previousRange', () => {
    expect(previousRange('hari', '2026-11-04', 1)).toEqual({ from: '2026-11-03', to: '2026-11-03' });
    expect(previousRange('minggu', '2026-11-04', 1)).toEqual({ from: '2026-10-26', to: '2026-11-01' });
    expect(previousRange('bulan', '2026-03-31', 1)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(previousRange('tahun', '2026-11-04', 1)).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  });
});
