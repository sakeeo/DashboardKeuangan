import { describe, expect, it } from 'vitest';
import { registerCash } from '@main/ipc/cash.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { createServices } from '@main/services/container';
import { createTestDb } from '../helpers/db';

function fakeRegistrar() {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  return { registrar, invoke: (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any> };
}
async function setup() {
  const db = createTestDb(); const { registrar, invoke } = fakeRegistrar();
  registerCash(createRouter(registrar), createServices(db), db);
  await invoke('business:setup', { name: 'Toko Berkah', businessType: 'RETAIL' });
  return { invoke };
}

describe('IPC profil usaha', () => {
  it('updateProfile lalu getProfile mengembalikan nilai baru', async () => {
    const { invoke } = await setup();
    expect((await invoke('business:updateProfile', { name: 'Toko Baru', email: 'a@b.id' })).success).toBe(true);
    expect((await invoke('business:getProfile')).data).toMatchObject({ name: 'Toko Baru', email: 'a@b.id' });
  });
  it('setLogo SVG ditolak VALIDATION_ERROR', async () => {
    const { invoke } = await setup();
    expect(await invoke('business:setLogo', { dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' })).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
  it('payload email salah ditolak VALIDATION_ERROR', async () => {
    const { invoke } = await setup();
    expect(await invoke('business:updateProfile', { email: 'x' })).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
});
