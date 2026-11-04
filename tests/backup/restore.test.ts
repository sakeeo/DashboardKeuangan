import { copyFileSync, readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { BackupService } from '@main/services/backup.service';
import { DbHolder } from '@main/database/holder';
import { RestoreService, findLatestValidBackup, verifyBackup } from '@main/services/restore.service';
import { listMigrations } from '@main/database/migrator';
import { makeFileDb } from '../helpers/file-db';

const cleanups: (() => void)[] = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });
const MAX = listMigrations().at(-1)!.version;

async function backed() {
  const f = makeFileDb(); cleanups.push(f.cleanup);
  const backup = await new BackupService(f.db, join(f.dir, 'backups')).create(f.ctx, 'MANUAL', '20260104_100000');
  return { ...f, backup };
}

describe('verifyBackup', () => {
  it('cadangan sah lolos', async () => {
    const { backup } = await backed();
    expect(verifyBackup(backup.filePath, MAX)).toMatchObject({ ok: true, problems: [], businessName: 'Toko Uji' });
  });
  it('bukan berkas SQLite', async () => {
    const { dir } = await backed(); const p = join(dir, 'palsu.db'); writeFileSync(p, 'bukan database');
    expect(verifyBackup(p, MAX).problems).toContain('NOT_SQLITE');
  });
  it('berkas terpotong ditolak', async () => {
    const { backup, dir } = await backed(); const p = join(dir, 'potong.db'); copyFileSync(backup.filePath, p);
    truncateSync(p, Math.floor(readFileSync(p).length / 2));
    expect(verifyBackup(p, MAX).ok).toBe(false);
  });
  it('jurnal tidak seimbang terdeteksi TRIAL_BALANCE', async () => {
    const { backup, dir, ctx } = await backed(); const p = join(dir, 'timpang.db'); copyFileSync(backup.filePath, p);
    const w = new Database(p);
    const acc = w.prepare("SELECT id FROM accounts WHERE code='1102'").pluck().get() as string;
    w.prepare("INSERT INTO journal_entries (id, business_id, journal_number, journal_date, description, source_module) VALUES ('jt', ?, 'JRN-X-1', '2026-01-01', 'x', 'MANUAL')").run(ctx.businessId);
    w.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('lt','jt',?,100,0)").run(acc);
    w.close();
    expect(verifyBackup(p, MAX).problems).toContain('TRIAL_BALANCE');
  });
  it('skema lebih baru dari aplikasi ditolak NEWER_SCHEMA', async () => {
    const { backup, dir } = await backed(); const p = join(dir, 'baru.db'); copyFileSync(backup.filePath, p);
    const w = new Database(p); w.prepare("INSERT INTO schema_migrations (version, name) VALUES (?, 'masa-depan')").run(MAX + 1); w.close();
    expect(verifyBackup(p, MAX).problems).toContain('NEWER_SCHEMA');
  });
});

describe('findLatestValidBackup', () => {
  it('memilih cadangan terbaru yang sehat dan melewati yang rusak', async () => {
    const f = makeFileDb(); cleanups.push(f.cleanup);
    const dir = join(f.dir, 'backups'); const svc = new BackupService(f.db, dir);
    await svc.create(f.ctx, 'MANUAL', '20260101_100000');
    const good = await svc.create(f.ctx, 'MANUAL', '20260102_100000');
    writeFileSync(join(dir, 'kerabat_backup_20260103_100000.db'), 'rusak');
    expect(findLatestValidBackup(dir, MAX)).toBe(good.filePath);
    expect(findLatestValidBackup(join(f.dir, 'kosong'), MAX)).toBeNull();
  });
});

describe('RestoreService.restore', () => {
  it('memulihkan keadaan cadangan dan menyimpan cadangan pengaman', async () => {
    const f = makeFileDb(); cleanups.push(f.cleanup);
    const bs = new BackupService(f.db, join(f.dir, 'backups'));
    const backup = await bs.create(f.ctx, 'MANUAL', '20260104_100000');
    f.db.prepare("UPDATE businesses SET name = 'Setelah Backup' WHERE id = ?").run(f.ctx.businessId);
    f.db.close();
    const holder = new DbHolder(f.file); holder.reopen();
    const res = await new RestoreService(holder, join(f.dir, 'backups'), MAX).restore(f.ctx, backup.filePath, '20260104_110000');
    expect(holder.db.prepare('SELECT name FROM businesses').pluck().get()).toBe('Toko Uji');
    const safety = new Database(res.safetyBackupPath, { readonly: true });
    expect(safety.prepare('SELECT name FROM businesses').pluck().get()).toBe('Setelah Backup');
    safety.close(); holder.close();
  });
  it('berkas tidak valid: BACKUP_INVALID dan DB hidup tidak berubah', async () => {
    const f = makeFileDb(); cleanups.push(f.cleanup); f.db.close();
    const bad = join(f.dir, 'rusak.db'); writeFileSync(bad, 'rusak');
    const holder = new DbHolder(f.file); holder.reopen();
    await expect(new RestoreService(holder, join(f.dir, 'backups'), MAX).restore(f.ctx, bad, '20260104_110000')).rejects.toMatchObject({ code: 'BACKUP_INVALID' });
    expect(holder.db.prepare('SELECT name FROM businesses').pluck().get()).toBe('Toko Uji');
    holder.close();
  });
});
