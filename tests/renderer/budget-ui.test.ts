import { describe, expect, it } from 'vitest';
import { budgetColor, budgetLabel } from '@renderer/lib/budget';
import { validateAsset } from '@renderer/lib/asset-form';

describe('budget ui', () => {
  it('label dan warna per level', () => {
    expect(budgetLabel('OK')).toBe('Aman'); expect(budgetLabel('WARN')).toBe('Hampir habis'); expect(budgetLabel('OVER')).toBe('Melebihi anggaran');
    expect(budgetColor('OVER')).toBe('error');
  });
  it('validateAsset', () => {
    expect(validateAsset({ name: '', cost: 0, residual: 0, usefulLifeMonths: 0 })).toEqual({
      name: 'Isi nama aset.', cost: 'Isi harga beli lebih dari 0.', usefulLifeMonths: 'Isi umur pakai (bulan).' });
    expect(validateAsset({ name: 'Laptop', cost: 1000, residual: 1000, usefulLifeMonths: 12 })).toEqual({ residual: 'Nilai sisa harus lebih kecil dari harga beli.' });
    expect(validateAsset({ name: 'Laptop', cost: 1000, residual: 0, usefulLifeMonths: 12 })).toEqual({});
  });
});
