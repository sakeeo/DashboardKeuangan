import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DbHolder } from '@main/database/holder';
import { listMigrations } from '@main/database/migrator';
import { registerBackup } from '@main/ipc/backup.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { makeFileDb } from '../helpers/file-db';

const cleanups: (() => void)[] = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });

function fakeRegistrar() {
  const handlers = new Map<string, (e: unknown, p: unknown) => Promise<unknown> | unknown>();
  const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn); } };
  return { registrar, invoke: (c: string, p?: unknown) => handlers.get(c)!({}, p) as Promise<any> };
}

function setup(pickedFile?: string) {
  const f = makeFileDb(); f.db.close();
  const holder = new DbHolder(f.file); holder.reopen();
  cleanups.push(() => { holder.close(); f.cleanup(); });
  const { registrar, invoke } = fakeRegistrar();
  const relaunch = vi.fn();
  const backupDir = join(f.dir, 'backups');
  registerBackup(createRouter(registrar), () => holder.db, {
    holder, backupDir, appMaxVersion: listMigrations().at(-1)!.version, relaunch,
    showOpenDialog: async () => pickedFile
  });
  return { f, invoke, relaunch, backupDir };
}

describe('IPC cadangan', () => {
  it('backup:create membuat berkas dan muncul di backup:list', async () => {
    const { invoke } = setup();
    const r = await invoke('backup:create');
    expect(r.success).toBe(true);
    expect(existsSync(r.data.filePath)).toBe(true);
    expect((await invoke('backup:list')).data.map((x: { filePath: string }) => x.filePath)).toContain(r.data.filePath);
  });
  it('backup:restore dengan berkas sah memanggil relaunch sekali', async () => {
    const { invoke, relaunch } = setup();
    const r = await invoke('backup:create');
    const res = await invoke('backup:restore', { filePath: r.data.filePath });
    expect(res.data).toMatchObject({ restored: true });
    expect(relaunch).toHaveBeenCalledTimes(1);
  });
  it('berkas rusak: BACKUP_INVALID dan relaunch tidak dipanggil', async () => {
    const { f, invoke, relaunch } = setup();
    const bad = join(f.dir, 'rusak.db'); writeFileSync(bad, 'rusak');
    const res = await invoke('backup:restore', { filePath: bad });
    expect(res).toMatchObject({ success: false, error: { code: 'BACKUP_INVALID' } });
    expect(relaunch).not.toHaveBeenCalled();
  });
  it('dialog dibatalkan: canceled tanpa relaunch', async () => {
    const { invoke, relaunch } = setup(undefined);
    expect((await invoke('backup:restore', {})).data).toEqual({ restored: false, canceled: true });
    expect(relaunch).not.toHaveBeenCalled();
  });
  it('pengaturan bawaan dan perubahan; restoreLatest tanpa cadangan sehat NOT_FOUND', async () => {
    const { invoke } = setup();
    expect((await invoke('backup:getSettings')).data).toEqual({ autoEnabled: true, retention: 30, lastRunDate: null });
    expect((await invoke('backup:setSettings', { autoEnabled: false, retention: 10 })).data).toMatchObject({ autoEnabled: false, retention: 10 });
    expect(await invoke('backup:restoreLatest')).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });
});
