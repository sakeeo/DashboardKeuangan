import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BrandRegistry } from '@main/services/brands/brand-registry';
import { expectCode } from '../helpers/expect-code';

let root: string;
const seq = () => { let n = 0; return () => `id${++n}`; };
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'brands-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe('BrandRegistry', () => {
  it('bootstrap: brand pertama memakai kerabat_finance.db di root dan ditulis ke brands.json', () => {
    const r = new BrandRegistry(root, seq());
    expect(r.active()).toEqual({ id: 'default', name: 'Usaha Saya', dir: '.' });
    expect(r.dbFile(r.active())).toBe(join(root, '.', 'kerabat_finance.db'));
    expect(r.backupDir(r.active())).toBe(join(root, '.', 'backups'));
    expect(JSON.parse(readFileSync(join(root, 'brands.json'), 'utf8')).activeId).toBe('default');
  });

  it('berkas rusak atau dir berbahaya: kembali ke brand pertama', () => {
    writeFileSync(join(root, 'brands.json'), '{bukan json');
    expect(new BrandRegistry(root, seq()).list()).toHaveLength(1);
    writeFileSync(join(root, 'brands.json'), JSON.stringify({ activeId: 'x', brands: [{ id: 'x', name: 'X', dir: '../luar' }] }));
    const r = new BrandRegistry(root, seq());
    expect(r.list().map((b) => b.id)).toEqual(['default']);
  });

  it('create: membuat folder, mendaftar, dan tersimpan', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('  Toko Kopi ');
    expect(b).toEqual({ id: 'id1', name: 'Toko Kopi', dir: 'brands/id1' });
    expect(existsSync(join(root, 'brands', 'id1'))).toBe(true);
    expect(r.dbFile(b)).toBe(join(root, 'brands/id1', 'kerabat_finance.db'));
    expect(new BrandRegistry(root, seq()).list().map((x) => x.name)).toEqual(['Usaha Saya', 'Toko Kopi']);
  });

  it('nama kosong, terlalu panjang, atau kembar ditolak', () => {
    const r = new BrandRegistry(root, seq());
    r.create('Toko Kopi');
    expectCode(() => r.create('   '), 'VALIDATION_ERROR');
    expectCode(() => r.create('a'.repeat(81)), 'VALIDATION_ERROR');
    expectCode(() => r.create('toko KOPI'), 'VALIDATION_ERROR');
  });

  it('rename: berhasil, dan nama brand lain ditolak', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    expect(r.rename(b.id, 'Kopi Senja').name).toBe('Kopi Senja');
    expectCode(() => r.rename(b.id, 'Usaha Saya'), 'VALIDATION_ERROR');
    expectCode(() => r.rename('tidak-ada', 'Baru'), 'NOT_FOUND');
    expect(r.rename(b.id, 'KOPI senja').name).toBe('KOPI senja');
  });

  it('switchTo: mengganti brand aktif dan tersimpan; id tidak dikenal ditolak', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    r.switchTo(b.id);
    expect(new BrandRegistry(root, seq()).active().id).toBe('id1');
    expectCode(() => r.switchTo('tidak-ada'), 'NOT_FOUND');
  });

  it('folder brand hilang: ditandai missing, tidak bisa dipilih, aktif jatuh ke brand yang ada', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    r.switchTo(b.id);
    rmSync(join(root, 'brands', 'id1'), { recursive: true });
    const again = new BrandRegistry(root, seq());
    expect(again.active().id).toBe('default');
    expect(again.list().find((x) => x.id === 'id1')?.missing).toBe(true);
    expectCode(() => again.switchTo('id1'), 'NOT_FOUND');
  });

  it('remove: brand non-aktif dihapus beserta foldernya; brand aktif ditolak', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    writeFileSync(join(root, 'brands', 'id1', 'kerabat_finance.db'), 'x');
    r.remove(b.id);
    expect(existsSync(join(root, 'brands', 'id1'))).toBe(false);
    expect(r.list().map((x) => x.id)).toEqual(['default']);
    expectCode(() => r.remove('default'), 'VALIDATION_ERROR');
    expectCode(() => r.remove('tidak-ada'), 'NOT_FOUND');
  });

  it('remove brand pertama: hanya berkas DB dan backups, bukan folder userData', () => {
    const r = new BrandRegistry(root, seq());
    const b = r.create('Toko Kopi');
    r.switchTo(b.id);
    for (const f of ['kerabat_finance.db', 'kerabat_finance.db-wal', 'kerabat_finance.db-shm', 'lain.txt']) writeFileSync(join(root, f), 'x');
    mkdirSync(join(root, 'backups')); writeFileSync(join(root, 'backups', 'a.db'), 'x');
    r.remove('default');
    for (const f of ['kerabat_finance.db', 'kerabat_finance.db-wal', 'kerabat_finance.db-shm', 'backups']) expect(existsSync(join(root, f))).toBe(false);
    expect(existsSync(join(root, 'lain.txt'))).toBe(true);
    expect(existsSync(join(root, 'brands.json'))).toBe(true);
    expect(existsSync(join(root, 'brands', 'id1'))).toBe(true);
  });

  it('syncName: mengubah nama brand, mengabaikan nama kosong', () => {
    const r = new BrandRegistry(root, seq());
    r.syncName('default', ' Toko Berkah ');
    expect(r.active().name).toBe('Toko Berkah');
    r.syncName('default', '   ');
    expect(r.active().name).toBe('Toko Berkah');
    expect(new BrandRegistry(root, seq()).active().name).toBe('Toko Berkah');
  });
});
