import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';
import { newId } from '@main/utils/id';
import { writeAudit } from '@main/utils/audit';

/** Nama berkas cadangan: `<nama usaha>_backup_<stempel>.db`; karakter terlarang Windows dibuang, spasi jadi garis bawah. */
export function backupFileName(businessName: string | null | undefined, stamp: string): string {
  const slug = (businessName ?? '').replace(/[\\/:*?"<>|]/g, '').trim().replace(/\s+/g, '_').replace(/^[._]+|[._]+$/g, '').slice(0, 40);
  return `${slug || 'usaha'}_backup_${stamp}.db`;
}

export interface BackupResult { id: string; filePath: string; fileSize: number; checksum: string }
export interface BackupRow {
  id: string; filePath: string; fileSize: number; type: 'MANUAL' | 'AUTOMATIC'; status: 'SUCCESS' | 'FAILED'; checksum: string | null; createdAt: string;
}

export class BackupService {
  constructor(private readonly db: Database.Database, private readonly backupDir: string) {}

  /** Cadangan lewat SQLite Online Backup API (aman terhadap mode WAL), diverifikasi integritasnya. */
  async create(ctx: Ctx, type: 'MANUAL' | 'AUTOMATIC', stamp: string): Promise<BackupResult> {
    const businessName = this.db.prepare('SELECT name FROM businesses LIMIT 1').pluck().get() as string | undefined;
    const filePath = join(this.backupDir, backupFileName(businessName, stamp));
    try {
      mkdirSync(this.backupDir, { recursive: true });
      this.db.pragma('wal_checkpoint(TRUNCATE)');
      await this.db.backup(filePath);
      const copy = new Database(filePath, { readonly: true, fileMustExist: true });
      try {
        if (copy.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('Pemeriksaan integritas salinan gagal');
      } finally { copy.close(); }
      const checksum = createHash('sha256').update(readFileSync(filePath)).digest('hex');
      const fileSize = statSync(filePath).size;
      const id = newId();
      this.db.prepare(`INSERT INTO backup_history (id, file_path, file_size, backup_type, status, checksum) VALUES (?, ?, ?, ?, 'SUCCESS', ?)`)
        .run(id, filePath, fileSize, type, checksum);
      writeAudit(this.db, ctx, 'BACKUP', 'BACKUP', id, undefined, { type, fileSize });
      return { id, filePath, fileSize, checksum };
    } catch (e) {
      try { rmSync(filePath, { force: true }); } catch { /* abaikan */ }
      this.db.prepare(`INSERT INTO backup_history (id, file_path, file_size, backup_type, status) VALUES (?, ?, 0, ?, 'FAILED')`).run(newId(), filePath, type);
      throw new AppError('BACKUP_INVALID', `Pencadangan gagal: ${(e as Error).message}`);
    }
  }

  list(): BackupRow[] {
    return (this.db.prepare('SELECT * FROM backup_history ORDER BY created_at DESC, rowid DESC').all() as any[]).map((r) => ({
      id: r.id, filePath: r.file_path, fileSize: r.file_size, type: r.backup_type, status: r.status, checksum: r.checksum, createdAt: r.created_at
    }));
  }

  delete(id: string): void {
    const row = this.db.prepare('SELECT file_path FROM backup_history WHERE id = ?').get(id) as { file_path: string } | undefined;
    if (!row) return;
    rmSync(row.file_path, { force: true });
    this.db.prepare('DELETE FROM backup_history WHERE id = ?').run(id);
  }
}
