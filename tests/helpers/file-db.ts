import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '@main/database/connection';
import { runMigrations } from '@main/database/migrator';
import { BusinessService } from '@main/services/business.service';

export function makeFileDb() {
  const dir = mkdtempSync(join(tmpdir(), 'kerabat-test-'));
  const file = join(dir, 'kerabat_finance.db');
  const db = openDatabase(file); runMigrations(db);
  const ctx = new BusinessService(db).setup({ name: 'Toko Uji', businessType: 'RETAIL' });
  return { dir, file, db, ctx, cleanup: () => { try { db.close(); } catch { /* sudah tertutup */ } rmSync(dir, { recursive: true, force: true }); } };
}
