import { describe, expect, it } from 'vitest';
import { validateQuickEntry } from '@renderer/lib/quick-entry';

describe('validateQuickEntry', () => {
  it('semua kosong menghasilkan tiga pesan', () => {
    expect(validateQuickEntry({ amount: 0, categoryId: null, financialAccountId: null })).toEqual({
      amount: 'Isi jumlah uang lebih dari 0.', categoryId: 'Pilih untuk apa uang ini.', financialAccountId: 'Pilih rekening.' });
  });
  it('lengkap tidak menghasilkan pesan', () => {
    expect(validateQuickEntry({ amount: 750_000, categoryId: 'c', financialAccountId: 'f' })).toEqual({});
  });
});
