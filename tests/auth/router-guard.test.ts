import { describe, expect, it, vi } from 'vitest';
import { registerAuth } from '@main/ipc/auth.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { registerSystem } from '@main/ipc/system.ipc';
import { AuthService } from '@main/services/auth.service';
import { AuthSession } from '@main/services/auth-session';
import { createTestDb, makeBusiness } from '../helpers/db';

function fakeRegistrar() {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  return { registrar, invoke: (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any> };
}

describe('penjaga kunci pada router', () => {
  it('terkunci: hanya auth:* dan system:* yang lolos, handler lain tidak dipanggil', async () => {
    const { registrar, invoke } = fakeRegistrar(); const db = createTestDb();
    const register = createRouter(registrar, { isLocked: () => true, openPrefixes: ['auth:', 'system:'] });
    registerSystem(register, db);
    const spy = vi.fn(() => null);
    register('business:getProfile', spy as never);
    expect((await invoke('system:getSchemaVersion')).success).toBe(true);
    expect(await invoke('business:getProfile')).toMatchObject({ success: false, error: { code: 'AUTH_LOCKED' } });
    expect(spy).not.toHaveBeenCalled();
  });
  it('tidak terkunci: semua kanal berjalan', async () => {
    const { registrar, invoke } = fakeRegistrar();
    const register = createRouter(registrar, { isLocked: () => false, openPrefixes: ['auth:'] });
    register('business:getProfile', () => null);
    expect((await invoke('business:getProfile')).success).toBe(true);
  });
});

describe('IPC auth', () => {
  it('alur status → pasang PIN → kunci → salah → benar', async () => {
    const db = createTestDb(); makeBusiness(db); const { registrar, invoke } = fakeRegistrar();
    const session = new AuthSession();
    registerAuth(createRouter(registrar), db, session, new AuthService(db, { cost: 4 }));
    expect((await invoke('auth:status')).data).toEqual({ enabled: false, locked: false });
    expect((await invoke('auth:setPin', { newPin: '123456' })).success).toBe(true);
    expect((await invoke('auth:status')).data).toEqual({ enabled: true, locked: false });
    await invoke('auth:lock');
    expect((await invoke('auth:status')).data).toEqual({ enabled: true, locked: true });
    expect(await invoke('auth:verify', { pin: 'salah!' })).toMatchObject({ success: false, error: { code: 'AUTH_FAILED' } });
    expect((await invoke('auth:verify', { pin: '123456' })).success).toBe(true);
    expect((await invoke('auth:status')).data).toEqual({ enabled: true, locked: false });
  });
});
