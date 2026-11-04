import { describe, expect, it } from 'vitest';
import { headerLines } from '@main/services/export/header';

const base = { name: 'Toko Berkah', address: null, phone: null, email: null, logoDataUrl: null };
describe('headerLines', () => {
  it('hanya nama bila profil kosong', () => { expect(headerLines(base)).toEqual({ name: 'Toko Berkah', lines: [] }); });
  it('alamat dan kontak digabung dengan titik tengah, entri kosong dibuang', () => {
    expect(headerLines({ ...base, address: 'Jl. Merdeka 1', phone: '0812-3456', email: 'toko@contoh.id' }).lines).toEqual(['Jl. Merdeka 1', '0812-3456 · toko@contoh.id']);
    expect(headerLines({ ...base, phone: '0812-3456' }).lines).toEqual(['0812-3456']);
    expect(headerLines({ ...base, email: 'toko@contoh.id' }).lines).toEqual(['toko@contoh.id']);
  });
});
