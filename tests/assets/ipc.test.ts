import { describe, expect, it } from 'vitest';
import { registerCash } from '@main/ipc/cash.ipc';
import { registerEquityAssets } from '@main/ipc/equity-assets.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { createServices } from '@main/services/container';
import { createTestDb } from '../helpers/db';

function fakeRegistrar() {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  return { registrar, invoke: (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any> };
}

function setup() {
  const db = createTestDb(); const { registrar, invoke } = fakeRegistrar();
  const register = createRouter(registrar); const services = createServices(db);
  registerCash(register, services, db); registerEquityAssets(register, services, db);
  return { invoke };
}

describe('IPC modal, aset, anggaran', () => {
  it('alur modal → aset → penyusutan → anggaran', async () => {
    const { invoke } = setup();
    await invoke('business:setup', { name: 'Toko', businessType: 'RETAIL' });
    const fa = (await invoke('financialAccount:create', { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' })).data;
    const accounts = (await invoke('coa:getAccounts')).data as { id: string; code: string }[];
    const id = (code: string) => accounts.find((a) => a.code === code)!.id;

    const cap = await invoke('equity:injectCapital', { date: '2026-01-10', amount: 10_000_000, financialAccountId: fa.id, idempotencyKey: 'ipc-eq-0001' });
    expect(cap.success).toBe(true);

    const suggested = (await invoke('asset:suggestAccounts', { assetAccountId: id('1501') })).data;
    expect(suggested).toEqual({ depreciationAccountId: id('1502'), expenseAccountId: id('6501') });
    const asset = await invoke('asset:register', { name: 'Laptop', assetAccountId: id('1501'), depreciationAccountId: suggested.depreciationAccountId,
      expenseAccountId: suggested.expenseAccountId, acquisitionDate: '2026-01-15', cost: 12_000_000, residual: 0, usefulLifeMonths: 12 });
    expect(asset.success).toBe(true);
    const dep = await invoke('asset:runDepreciation', { periodKey: '2026-03' });
    expect(dep.data.posted).toBe(3);

    expect((await invoke('budget:set', { accountId: id('6301'), periodKey: '2026-01', amount: 2_000_000 })).success).toBe(true);
    const vs = await invoke('budget:vsActual', { periodKey: '2026-01' });
    expect(vs.data).toHaveLength(1);
    expect(vs.data[0]).toMatchObject({ budget: 2_000_000, actual: 0, level: 'OK' });
  });

  it('payload tidak valid ditolak VALIDATION_ERROR', async () => {
    const { invoke } = setup();
    const res = await invoke('equity:injectCapital', { date: '2026-01-10', amount: -1, financialAccountId: 'x', idempotencyKey: 'ipc-eq-0002' });
    expect(res).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
});
