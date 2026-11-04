import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { BackupService, backupFileName } from '@main/services/backup.service';
import { makeFileDb } from '../helpers/file-db';

const cleanups: (() => void)[] = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });
function setup() { const f = makeFileDb(); cleanups.push(f.cleanup); return { ...f, svc: new BackupService(f.db, join(f.dir, 'backups')) }; }

describe('BackupService.create', () => {
  it('membuat salinan valid dengan checksum SHA-256 yang cocok', async () => {
    const { ctx, svc } = setup();
    const r = await svc.create(ctx, 'MANUAL', '20260104_103000');
    expect(r.filePath.endsWith('Toko_Uji_backup_20260104_103000.db')).toBe(true);
    expect(existsSync(r.filePath)).toBe(true);
    expect(r.fileSize).toBeGreaterThan(0);
    expect(r.checksum).toBe(createHash('sha256').update(readFileSync(r.filePath)).digest('hex'));
    const copy = new Database(r.filePath, { readonly: true });
    expect(copy.prepare('SELECT name FROM businesses').pluck().get()).toBe('Toko Uji');
    copy.close();
  });
  it('mencatat riwayat dan list terbaru dahulu', async () => {
    const { ctx, svc } = setup();
    await svc.create(ctx, 'MANUAL', '20260104_100000'); await svc.create(ctx, 'AUTOMATIC', '20260105_100000');
    const rows = svc.list();
    expect(rows.map((r) => r.type)).toEqual(['AUTOMATIC', 'MANUAL']);
    expect(rows.every((r) => r.status === 'SUCCESS')).toBe(true);
  });
  it('data yang ditulis setelah backup tidak ada di salinan', async () => {
    const { db, ctx, svc } = setup();
    const r = await svc.create(ctx, 'MANUAL', '20260104_100000');
    db.prepare("UPDATE businesses SET name = 'Berubah' WHERE id = ?").run(ctx.businessId);
    const copy = new Database(r.filePath, { readonly: true });
    expect(copy.prepare('SELECT name FROM businesses').pluck().get()).toBe('Toko Uji');
    copy.close();
  });
  it('delete menghapus berkas dan barisnya', async () => {
    const { ctx, svc } = setup();
    const r = await svc.create(ctx, 'AUTOMATIC', '20260104_100000');
    svc.delete(r.id);
    expect(existsSync(r.filePath)).toBe(false);
    expect(svc.list()).toHaveLength(0);
  });
  it('folder tujuan tidak bisa dibuat: BACKUP_INVALID, baris FAILED, tidak ada berkas', async () => {
    const { dir, db, ctx } = setup();
    const blocker = join(dir, 'blocker'); writeFileSync(blocker, 'x');
    const bad = new BackupService(db, join(blocker, 'sub'));
    await expect(bad.create(ctx, 'MANUAL', '20260104_100000')).rejects.toMatchObject({ code: 'BACKUP_INVALID' });
    expect(db.prepare('SELECT status FROM backup_history').pluck().all()).toEqual(['FAILED']);
  });
});

describe('backupFileName', () => {
  it('memakai nama usaha, membuang karakter terlarang, spasi jadi garis bawah', () => {
    expect(backupFileName('Toko Berkah', '20260104_103000')).toBe('Toko_Berkah_backup_20260104_103000.db');
    expect(backupFileName('Kopi: "Senja" / Pagi?', '20260104_103000')).toBe('Kopi_Senja_Pagi_backup_20260104_103000.db');
  });
  it('nama kosong atau hanya simbol: usaha; nama panjang dipotong 40 karakter', () => {
    expect(backupFileName(undefined, 's')).toBe('usaha_backup_s.db');
    expect(backupFileName('???', 's')).toBe('usaha_backup_s.db');
    expect(backupFileName('a'.repeat(60), 's')).toBe(`${'a'.repeat(40)}_backup_s.db`);
  });
});
