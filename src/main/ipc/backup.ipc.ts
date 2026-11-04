import { rmSync } from 'node:fs';
import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { BackupSettings } from '@shared/ipc/backup';
import { currentCtx, requireCtx } from '../context';
import type { DbHolder } from '../database/holder';
import { AutoBackupService } from '../services/auto-backup.service';
import { BackupService } from '../services/backup.service';
import { RestoreService, findLatestValidBackup, verifyBackup } from '../services/restore.service';
import { SettingsService } from '../services/settings.service';
import { stampNow } from '../utils/clock';
import type { Register } from './router';

export interface BackupDeps {
  holder: DbHolder; backupDir: string; appMaxVersion: number;
  showOpenDialog(): Promise<string | undefined>;
  relaunch(): void;
}

export function registerBackup(register: Register, getDb: () => Database.Database, deps: BackupDeps) {
  const db = getDb();
  const settings = new SettingsService(db);
  const backup = new BackupService(db, deps.backupDir);
  const auto = new AutoBackupService(settings, backup);
  const restore = new RestoreService(deps.holder, deps.backupDir, deps.appMaxVersion);
  const ctx = () => requireCtx(db);

  const readSettings = (): BackupSettings => {
    const c = ctx();
    return {
      autoEnabled: settings.get(c, 'backup.auto.enabled', '1') === '1',
      retention: Number(settings.get(c, 'backup.retention', '30')),
      lastRunDate: settings.get(c, 'backup.auto.lastRunDate', '') || null
    };
  };

  register('backup:create', () => backup.create(ctx(), 'MANUAL', stampNow()));
  register('backup:list', () => backup.list());
  register('backup:getSettings', () => readSettings());
  register('backup:setSettings', (i) => {
    const c = ctx();
    if (i.autoEnabled !== undefined) settings.set(c, 'backup.auto.enabled', i.autoEnabled ? '1' : '0');
    if (i.retention !== undefined) settings.set(c, 'backup.retention', String(i.retention));
    return readSettings();
  });
  register('backup:verify', (i) => verifyBackup(i.filePath, deps.appMaxVersion));
  register('backup:restore', async (i) => {
    const file = i.filePath ?? await deps.showOpenDialog();
    if (!file) return { restored: false, canceled: true };
    const r = await restore.restore(ctx(), file, stampNow());
    deps.relaunch();
    return { restored: true, safetyBackupPath: r.safetyBackupPath };
  });
  register('backup:restoreLatest', async () => {
    const file = findLatestValidBackup(deps.backupDir, deps.appMaxVersion);
    if (!file) throw new AppError('NOT_FOUND', 'Tidak ada cadangan yang sehat ditemukan');
    const r = await restore.restore(ctx(), file, stampNow());
    deps.relaunch();
    return { restored: true, safetyBackupPath: r.safetyBackupPath };
  });

  // Hapus seluruh data: cadangan pengaman dibuat dulu, lalu berkas database dihapus dan aplikasi dimulai ulang (kembali ke halaman setup).
  register('data:reset', async () => {
    const c = currentCtx(db);
    const safety = c ? backup.create(c, 'MANUAL', stampNow()) : null;
    const safetyBackupPath = safety ? (await safety).filePath : null;
    deps.holder.close();
    for (const f of [deps.holder.file, `${deps.holder.file}-wal`, `${deps.holder.file}-shm`]) rmSync(f, { force: true });
    deps.relaunch();
    return { safetyBackupPath };
  });

  return { auto };
}
