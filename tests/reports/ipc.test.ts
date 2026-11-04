import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { registerCash } from '@main/ipc/cash.ipc';
import { registerReports } from '@main/ipc/reports.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { createServices } from '@main/services/container';
import { createTestDb } from '../helpers/db';

const dirs: string[] = [];
afterEach(() => { while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true }); });

function fakeRegistrar() {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  return { registrar, invoke: (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any> };
}

async function setup(savePath: string | undefined = undefined) {
  const db = createTestDb(); const { registrar, invoke } = fakeRegistrar();
  const dir = mkdtempSync(join(tmpdir(), 'kerabat-rep-')); dirs.push(dir);
  const target = savePath === undefined ? join(dir, 'laporan.xlsx') : savePath;
  const written: string[] = [];
  const register = createRouter(registrar); const services = createServices(db);
  registerCash(register, services, db);
  registerReports(register, services, db, {
    showSaveDialog: async () => (target === '' ? undefined : target),
    writeFile: async (p, buf) => { (await import('node:fs')).writeFileSync(p, buf); written.push(p); }
  });
  await invoke('business:setup', { name: 'Toko Berkah', businessType: 'RETAIL' });
  const fa = (await invoke('financialAccount:create', { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' })).data;
  const cats = (await invoke('category:list', { type: 'INCOME' })).data;
  await invoke('transaction:create', { type: 'INCOME', date: '2026-01-10', amount: 1_000_000, categoryId: cats[0].id, financialAccountId: fa.id, idempotencyKey: 'rep-key-0001' });
  return { invoke, target, written };
}

describe('IPC laporan', () => {
  it('report:profitLoss menghitung laba bersih', async () => {
    const { invoke } = await setup();
    const r = await invoke('report:profitLoss', { from: '2026-01-01', to: '2026-01-31' });
    expect(r.data.netProfit).toBe(1_000_000);
  });
  it('journal:postManual timpang ditolak; journal:reverse sukses', async () => {
    const { invoke } = await setup();
    const accounts = (await invoke('coa:getAccounts')).data as { id: string; code: string }[];
    const id = (c: string) => accounts.find((a) => a.code === c)!.id;
    const bad = await invoke('journal:postManual', { date: '2026-01-11', description: 'Uji', lines: [{ accountId: id('1102'), debit: 500, credit: 0 }, { accountId: id('4101'), debit: 0, credit: 400 }] });
    expect(bad).toMatchObject({ success: false, error: { code: 'UNBALANCED_JOURNAL_ERROR' } });
    const list = (await invoke('journal:list', {})).data;
    expect(list.total).toBe(1);
    expect((await invoke('journal:reverse', { journalId: list.rows[0].id, reason: 'Salah' })).success).toBe(true);
  });
  it('export:report menulis berkas xlsx (zip) dan mengembalikan filePath', async () => {
    const { invoke, target } = await setup();
    const r = await invoke('export:report', { report: 'profitLoss', format: 'xlsx', from: '2026-01-01', to: '2026-01-31' });
    expect(r.data.filePath).toBe(target);
    expect(existsSync(target)).toBe(true);
    expect(readFileSync(target).subarray(0, 2).toString()).toBe('PK');
  });
  it('export xlsx memuat kop dari profil usaha (alamat) dan logo', async () => {
    const { invoke, target } = await setup();
    const sharp = (await import('sharp')).default;
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#0F172A' } }).png().toBuffer();
    await invoke('business:updateProfile', { address: 'Jl. Merdeka 1', phone: '0812-3456' });
    expect((await invoke('business:setLogo', { dataUrl: `data:image/png;base64,${png.toString('base64')}` })).success).toBe(true);
    await invoke('export:report', { report: 'profitLoss', format: 'xlsx', from: '2026-01-01', to: '2026-01-31' });
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(target);
    const ws = wb.worksheets[0];
    expect(ws.getImages()).toHaveLength(1);
    expect(ws.getCell('B2').value).toBe('Jl. Merdeka 1');
    expect(ws.getCell('B3').value).toBe('0812-3456');
  });
  it('dialog dibatalkan: canceled dan tidak ada berkas', async () => {
    const { invoke, written } = await setup('');
    const r = await invoke('export:report', { report: 'profitLoss', format: 'pdf', from: '2026-01-01', to: '2026-01-31' });
    expect(r.data).toEqual({ canceled: true });
    expect(written).toHaveLength(0);
  });
  it('tutup buku lalu buka kunci periode ditolak PERIOD_LOCKED', async () => {
    const { invoke } = await setup();
    expect((await invoke('fiscal:close', { year: 2026 })).success).toBe(true);
    expect(await invoke('period:unlock', { periodKey: '2026-01' })).toMatchObject({ success: false, error: { code: 'PERIOD_LOCKED' } });
  });
});
