import { describe, expect, it } from 'vitest';
import { createRouter, type Registrar } from '@main/ipc/router';
import { registerSystem } from '@main/ipc/system.ipc';
import { AppError } from '@shared/errors';
import { listMigrations } from '@main/database/migrator';
import { createTestDb } from '../helpers/db';

function fakeRegistrar() {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  return { registrar, invoke: (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any> };
}

describe('IPC router', () => {
  it('mengembalikan data untuk kanal valid', async () => {
    const { registrar, invoke } = fakeRegistrar();
    registerSystem(createRouter(registrar), createTestDb());
    const res = await invoke('system:getSchemaVersion');
    expect(res.success).toBe(true);
    expect(res.data.version).toBe(listMigrations().at(-1)?.version ?? 0);
    expect(res.data.tableCount).toBeGreaterThan(0);
  });
  it('memetakan AppError ke error.code', async () => {
    const { registrar, invoke } = fakeRegistrar();
    createRouter(registrar)('system:getSchemaVersion', () => { throw new AppError('PERIOD_LOCKED', 'terkunci'); });
    const res = await invoke('system:getSchemaVersion');
    expect(res).toMatchObject({ success: false, error: { code: 'PERIOD_LOCKED' } });
  });
  it('menolak payload yang tidak lolos zod', async () => {
    const { registrar, invoke } = fakeRegistrar();
    registerSystem(createRouter(registrar), createTestDb());
    const res = await invoke('system:getSchemaVersion', { aneh: 1 });
    expect(res).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
});
