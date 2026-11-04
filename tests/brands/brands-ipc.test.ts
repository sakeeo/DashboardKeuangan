import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerBrands, type BrandsDeps } from '@main/ipc/brands.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { BrandRegistry } from '@main/services/brands/brand-registry';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'brands-ipc-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

function setup(opts: { locked?: boolean; dbName?: string } = {}) {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  const invoke = (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any>;
  let n = 0; const registry = new BrandRegistry(root, () => `id${++n}`);
  const calls = { relaunch: 0, names: [] as { file: string; name: string; isActive: boolean }[] };
  const deps: BrandsDeps = {
    currentName: () => opts.dbName,
    setBusinessName: (file, name, isActive) => { calls.names.push({ file, name, isActive }); },
    relaunch: () => { calls.relaunch += 1; }
  };
  const register = createRouter(registrar, opts.locked ? { isLocked: () => true, openPrefixes: ['auth:', 'system:', 'brands:list', 'brands:switch'] } : undefined);
  registerBrands(register, registry, deps);
  return { invoke, registry, calls };
}

describe('brands IPC', () => {
  it('list: brand aktif dan nama diselaraskan dari DB', async () => {
    const t = setup({ dbName: 'Toko Berkah' });
    const r = await t.invoke('brands:list');
    expect(r.data).toEqual([{ id: 'default', name: 'Toko Berkah', active: true, missing: false }]);
  });
  it('create: membuat, berpindah, dan memuat ulang', async () => {
    const t = setup();
    const r = await t.invoke('brands:create', { name: 'Kopi Senja' });
    expect(r).toEqual({ success: true, data: { id: 'id1' } });
    expect(t.registry.active().id).toBe('id1');
    expect(t.calls.relaunch).toBe(1);
  });
  it('create: nama kembar ditolak tanpa memuat ulang', async () => {
    const t = setup(); await t.invoke('brands:create', { name: 'Kopi Senja' }); t.calls.relaunch = 0;
    const r = await t.invoke('brands:create', { name: 'kopi senja' });
    expect(r.error.code).toBe('VALIDATION_ERROR'); expect(t.calls.relaunch).toBe(0);
  });
  it('switch: brand yang sama tidak memuat ulang, brand lain memuat ulang', async () => {
    const t = setup(); await t.invoke('brands:create', { name: 'Kopi Senja' }); t.calls.relaunch = 0;
    await t.invoke('brands:switch', { id: 'id1' });
    expect(t.calls.relaunch).toBe(0);
    await t.invoke('brands:switch', { id: 'default' });
    expect(t.registry.active().id).toBe('default'); expect(t.calls.relaunch).toBe(1);
  });
  it('rename: brand aktif dan tidak aktif meneruskan penanda isActive', async () => {
    const t = setup(); await t.invoke('brands:create', { name: 'Kopi Senja' }); // aktif = id1
    await t.invoke('brands:rename', { id: 'id1', name: 'Kopi Pagi' });
    await t.invoke('brands:rename', { id: 'default', name: 'Toko Lama' });
    expect(t.calls.names.map((x) => [x.name, x.isActive])).toEqual([['Kopi Pagi', true], ['Toko Lama', false]]);
    expect(t.registry.get('id1')?.name).toBe('Kopi Pagi');
  });
  it('delete: nama konfirmasi harus cocok, brand aktif ditolak', async () => {
    const t = setup(); await t.invoke('brands:create', { name: 'Kopi Senja' }); // aktif = id1
    expect((await t.invoke('brands:delete', { id: 'default', confirmName: 'salah' })).error.code).toBe('VALIDATION_ERROR');
    expect((await t.invoke('brands:delete', { id: 'id1', confirmName: 'Kopi Senja' })).error.code).toBe('VALIDATION_ERROR');
    expect((await t.invoke('brands:delete', { id: 'default', confirmName: 'usaha saya' })).success).toBe(true);
    expect(t.registry.list().map((b) => b.id)).toEqual(['id1']);
  });
  it('terkunci: list dan switch jalan, create/rename/delete ditolak', async () => {
    const t = setup({ locked: true });
    expect((await t.invoke('brands:list')).success).toBe(true);
    for (const [c, p] of [['brands:create', { name: 'X' }], ['brands:rename', { id: 'default', name: 'X' }], ['brands:delete', { id: 'default', confirmName: 'X' }]] as const)
      expect((await t.invoke(c, p)).error.code).toBe('AUTH_LOCKED');
  });
});
