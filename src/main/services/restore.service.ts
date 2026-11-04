import { closeSync, copyFileSync, existsSync, openSync, readSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';
import type { DbHolder } from '@main/database/holder';
import { runMigrations } from '@main/database/migrator';
import { BackupService } from './backup.service';

export interface VerifyResult { ok: boolean; problems: string[]; businessName: string | null; schemaVersion: number }

/** Memeriksa berkas cadangan (hanya baca, tidak pernah menulis). */
export function verifyBackup(file: string, appMaxVersion: number): VerifyResult {
  const result: VerifyResult = { ok: false, problems: [], businessName: null, schemaVersion: 0 };
  if (!existsSync(file)) { result.problems.push('OPEN_FAILED'); return result; }
  const head = Buffer.alloc(16);
  const fd = openSync(file, 'r');
  try { readSync(fd, head, 0, 16, 0); } finally { closeSync(fd); }
  if (head.toString('latin1') !== 'SQLite format 3\0') { result.problems.push('NOT_SQLITE'); return result; }

  let db: Database.Database;
  try { db = new Database(file, { readonly: true, fileMustExist: true }); } catch { result.problems.push('OPEN_FAILED'); return result; }
  try {
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') result.problems.push('INTEGRITY');
    if ((db.pragma('foreign_key_check') as unknown[]).length > 0) result.problems.push('FOREIGN_KEYS');
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get()) {
      result.problems.push('NO_MIGRATIONS');
    } else {
      result.schemaVersion = (db.prepare('SELECT COALESCE(MAX(version), 0) FROM schema_migrations').pluck().get() as number);
      if (result.schemaVersion > appMaxVersion) result.problems.push('NEWER_SCHEMA');
      const t = db.prepare(`SELECT COALESCE(SUM(jl.debit), 0) AS d, COALESCE(SUM(jl.credit), 0) AS c FROM journal_lines jl
        JOIN journal_entries je ON je.id = jl.journal_entry_id WHERE je.status IN ('POSTED','REVERSED')`).get() as { d: number; c: number };
      if (t.d !== t.c) result.problems.push('TRIAL_BALANCE');
      result.businessName = (db.prepare('SELECT name FROM businesses LIMIT 1').pluck().get() as string | undefined) ?? null;
    }
  } catch {
    if (!result.problems.includes('INTEGRITY')) result.problems.push('INTEGRITY');
  } finally { db.close(); }
  result.ok = result.problems.length === 0;
  return result;
}

/** Cadangan terbaru yang lolos verifikasi (skenario "buka cadangan darurat"), atau null. */
export function findLatestValidBackup(backupDir: string, appMaxVersion: number): string | null {
  if (!existsSync(backupDir)) return null;
  // Nama lama `kerabat_backup_<stempel>.db` dan baru `<nama usaha>_backup_<stempel>.db`; urut menurut stempel agar ganti nama usaha tidak mengacaukan urutan.
  const stampOf = (n: string) => /_backup_(\d{8}_\d{6})\.db$/.exec(n)?.[1];
  const names = readdirSync(backupDir).filter((n) => stampOf(n)).sort((a, b) => stampOf(b)!.localeCompare(stampOf(a)!));
  for (const n of names) if (verifyBackup(join(backupDir, n), appMaxVersion).ok) return join(backupDir, n);
  return null;
}

export class RestoreService {
  constructor(private readonly holder: DbHolder, private readonly backupDir: string, private readonly appMaxVersion: number) {}

  async restore(ctx: Ctx, file: string, stamp: string): Promise<{ safetyBackupPath: string }> {
    const v = verifyBackup(file, this.appMaxVersion);
    if (!v.ok) throw new AppError('BACKUP_INVALID', 'Berkas cadangan tidak valid atau rusak', { problems: v.problems });
    const safety = await new BackupService(this.holder.db, this.backupDir).create(ctx, 'AUTOMATIC', stamp);
    this.holder.close();
    for (const suffix of ['-wal', '-shm']) rmSync(this.holder.file + suffix, { force: true });
    copyFileSync(file, this.holder.file);
    runMigrations(this.holder.reopen());
    return { safetyBackupPath: safety.filePath };
  }
}
