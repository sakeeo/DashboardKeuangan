import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';

export function currentCtx(db: Database.Database): Ctx | null {
  const r = db.prepare(`SELECT b.id AS businessId,
    (SELECT u.id FROM users u WHERE u.business_id = b.id ORDER BY u.created_at, u.rowid LIMIT 1) AS userId
    FROM businesses b LIMIT 1`).get() as { businessId: string; userId: string | null } | undefined;
  return r ? { businessId: r.businessId, userId: r.userId } : null;
}

export function requireCtx(db: Database.Database): Ctx {
  const ctx = currentCtx(db);
  if (!ctx) throw new AppError('NOT_FOUND', 'Usaha belum disiapkan');
  return ctx;
}
