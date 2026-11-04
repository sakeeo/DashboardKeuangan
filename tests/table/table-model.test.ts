import { describe, expect, it } from 'vitest';
import { applyTable, fitRows } from '@renderer/lib/table-model';

interface R { name: string; amount: number }
const rows: R[] = Array.from({ length: 25 }, (_, i) => ({ name: i % 5 === 0 ? `Bu Ani ${i}` : `Pak Budi ${i}`, amount: (i * 7919) % 1000 }));
const base = { searchText: (r: R) => r.name, sortValue: (k: string, r: R) => (k === 'amount' ? r.amount : r.name), pageSize: 10 };

describe('applyTable', () => {
  it('memaginasi dan menghitung total/pageCount', () => {
    const r = applyTable(rows, { ...base, page: 0 });
    expect(r).toMatchObject({ total: 25, pageCount: 3, page: 0 }); expect(r.rows).toHaveLength(10);
    expect(applyTable(rows, { ...base, page: 2 }).rows).toHaveLength(5);
  });
  it('halaman dijepit ke rentang valid', () => {
    expect(applyTable(rows, { ...base, page: 99 }).page).toBe(2);
    expect(applyTable(rows, { ...base, page: -3 }).page).toBe(0);
  });
  it('pencarian tidak peka huruf besar/kecil dan semua kata harus cocok', () => {
    expect(applyTable(rows, { ...base, page: 0, search: 'bu ani' }).total).toBe(5);
    expect(applyTable(rows, { ...base, page: 0, search: 'ani 10' }).total).toBe(1);
    expect(applyTable(rows, { ...base, page: 0, search: 'tidak ada' }).total).toBe(0);
  });
  it('mengurutkan angka secara numerik dan teks menurut locale Indonesia; sort stabil', () => {
    const asc = applyTable(rows, { ...base, page: 0, sort: { key: 'amount', dir: 'asc' } }).rows.map((r) => r.amount);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = applyTable(rows, { ...base, page: 0, sort: { key: 'amount', dir: 'desc' } }).rows.map((r) => r.amount);
    expect(desc[0]).toBe(Math.max(...rows.map((r) => r.amount)));
    const names = applyTable(rows, { ...base, page: 0, pageSize: 25, sort: { key: 'name', dir: 'asc' } }).rows.map((r) => r.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'id', { numeric: true })));
  });
  it('pencarian dilakukan sebelum pengurutan dan paginasi', () => {
    const r = applyTable(rows, { ...base, page: 0, pageSize: 3, search: 'bu ani', sort: { key: 'amount', dir: 'desc' } });
    expect(r.total).toBe(5); expect(r.rows).toHaveLength(3); expect(r.pageCount).toBe(2);
  });
  it('data kosong: pageCount minimal 1', () => { expect(applyTable([], { ...base, page: 0 })).toMatchObject({ total: 0, pageCount: 1, page: 0 }); });
});

describe('fitRows', () => {
  it('baris = floor((tinggi - cadangan) / tinggi baris), minimal 3', () => {
    expect(fitRows(520, 40, 40)).toBe(12);
    expect(fitRows(100, 40, 40)).toBe(3);
    expect(fitRows(0, 40, 0)).toBe(3);
    expect(fitRows(100, 40, 40, 1)).toBe(1);
  });
});
