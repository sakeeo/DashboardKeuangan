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

function setup() {
  const db = createTestDb(); const { registrar, invoke } = fakeRegistrar();
  registerCash(createRouter(registrar), createServices(db), db);
  return { db, invoke };
}

describe('IPC kas & transaksi', () => {
  it('sebelum setup: NOT_FOUND', async () => {
    const { invoke } = setup();
    expect(await invoke('transaction:list')).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });

  it('alur setup → rekening → catat → daftar → batalkan', async () => {
    const { invoke } = setup();
    expect((await invoke('business:setup', { name: 'Toko Berkah', businessType: 'RETAIL' })).success).toBe(true);
    const fa = await invoke('financialAccount:create', { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' });
    expect(fa.success).toBe(true);
    const cats = await invoke('category:list', { type: 'INCOME' });
    expect(cats.data.map((c: { name: string }) => c.name)).toContain('Penjualan barang');
    const created = await invoke('transaction:create', {
      type: 'INCOME', date: '2026-01-10', amount: 100_000, categoryId: cats.data[0].id, financialAccountId: fa.data.id, idempotencyKey: 'ipc-key-0001' });
    expect(created.success).toBe(true);
    expect((await invoke('transaction:list')).data.total).toBe(1);
    expect((await invoke('transaction:reverse', { id: created.data.transactionId, reason: 'Salah catat' })).success).toBe(true);
    expect((await invoke('transaction:list', { status: 'REVERSED' })).data.total).toBe(1);
  });

  it('payload tidak valid ditolak VALIDATION_ERROR', async () => {
    const { invoke } = setup();
    await invoke('business:setup', { name: 'Toko', businessType: 'RETAIL' });
    const res = await invoke('transaction:create', { type: 'INCOME', date: '2026-01-10', amount: -5, categoryId: 'x', financialAccountId: 'y', idempotencyKey: 'ipc-key-0002' });
    expect(res).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
});
