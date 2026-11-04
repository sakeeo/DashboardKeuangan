import { describe, expect, it } from 'vitest';
import { assertRupiah, formatIDR, parseRupiah } from '@shared/money';

describe('money', () => {
  it('assertRupiah menolak pecahan, negatif, NaN', () => {
    expect(() => assertRupiah(10.5)).toThrow(/INVALID_AMOUNT|bilangan bulat/);
    expect(() => assertRupiah(-1)).toThrow();
    expect(() => assertRupiah(NaN)).toThrow();
    expect(() => assertRupiah(1500000)).not.toThrow();
  });
  it('formatIDR memformat Rupiah penuh', () => {
    expect(formatIDR(1500000).replace(/\s/g, ' ')).toBe('Rp 1.500.000');
    expect(formatIDR(-750000, { accountingFormat: true }).replace(/\s/g, ' ')).toBe('(Rp 750.000)');
    expect(formatIDR(4500000, { showSign: true }).replace(/\s/g, ' ')).toBe('+Rp 4.500.000');
  });
  it('parseRupiah membuang pemisah ribuan', () => {
    expect(parseRupiah('1.500.000')).toBe(1500000);
    expect(parseRupiah('Rp 2.000')).toBe(2000);
    expect(parseRupiah('')).toBe(0);
  });
});
