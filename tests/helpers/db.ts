import Database from 'better-sqlite3';
import { runMigrations } from '@main/database/migrator';
import { BusinessService } from '@main/services/business.service';
import type { Ctx } from '@shared/types';

export function createTestDb(): Database.Database {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  runMigrations(db);
  return db;
}

export function makeBusiness(db: Database.Database): { ctx: Ctx; acc: Record<string, string> } {
  const ctx = new BusinessService(db).setup({ name: 'Toko Uji', businessType: 'RETAIL' });
  const rows = db.prepare('SELECT code, id FROM accounts WHERE business_id = ?').all(ctx.businessId) as { code: string; id: string }[];
  return { ctx, acc: Object.fromEntries(rows.map((r) => [r.code, r.id])) };
}
