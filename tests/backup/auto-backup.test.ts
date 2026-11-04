import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AutoBackupService } from '@main/services/auto-backup.service';
import { BackupService } from '@main/services/backup.service';
import { SettingsService } from '@main/services/settings.service';
import { makeFileDb } from '../helpers/file-db';

const cleanups: (() => void)[] = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });
function setup() {
  const f = makeFileDb(); cleanups.push(f.cleanup);
  const settings = new SettingsService(f.db); const backup = new BackupService(f.db, join(f.dir, 'backups'));
  return { ...f, settings, backup, auto: new AutoBackupService(settings, backup) };
}

describe('AutoBackupService', () => {
  it('sekali per hari: pertama membuat, kedua hari sama SKIPPED, hari berikutnya membuat lagi', async () => {
    const { ctx, auto, backup } = setup();
    const a = await auto.runIfDue(ctx, '2026-01-04', '20260104_100000');
    expect(a).not.toBe('SKIPPED');
    expect(await auto.runIfDue(ctx, '2026-01-04', '20260104_110000')).toBe('SKIPPED');
    expect(await auto.runIfDue(ctx, '2026-01-05', '20260105_100000')).not.toBe('SKIPPED');
    expect(backup.list().filter((r) => r.type === 'AUTOMATIC')).toHaveLength(2);
  });
  it('dimatikan: selalu SKIPPED', async () => {
    const { ctx, auto, settings } = setup();
    settings.set(ctx, 'backup.auto.enabled', '0');
    expect(await auto.runIfDue(ctx, '2026-01-04', '20260104_100000')).toBe('SKIPPED');
  });
  it('retensi 3: hanya 3 AUTOMATIC terbaru tersisa, MANUAL tidak pernah dihapus', async () => {
    const { ctx, auto, settings, backup } = setup();
    settings.set(ctx, 'backup.retention', '3');
    const manual = await backup.create(ctx, 'MANUAL', '20251231_100000');
    for (let d = 1; d <= 5; d++) await auto.runIfDue(ctx, `2026-01-0${d}`, `2026010${d}_100000`);
    const rows = backup.list();
    expect(rows.filter((r) => r.type === 'AUTOMATIC')).toHaveLength(3);
    expect(rows.filter((r) => r.type === 'AUTOMATIC').map((r) => r.filePath.slice(-18, -3)).sort()).toEqual(['20260103_100000', '20260104_100000', '20260105_100000']);
    expect(existsSync(manual.filePath)).toBe(true);
  });
  it('retensi bawaan 30 dan SettingsService.get memakai fallback', () => {
    const { ctx, settings } = setup();
    expect(settings.get(ctx, 'backup.retention', '30')).toBe('30');
    settings.set(ctx, 'backup.retention', '5'); settings.set(ctx, 'backup.retention', '7');
    expect(settings.get(ctx, 'backup.retention', '30')).toBe('7');
  });
});
