import type Database from 'better-sqlite3';
import type { Ctx } from '@shared/types';
import { newId } from './id';

export function writeAudit(
  db: Database.Database, ctx: Ctx, action: string, entityType: string, entityId: string,
  oldValue?: unknown, newValue?: unknown
): void {
  db.prepare(`INSERT INTO audit_logs (id, business_id, user_id, action, entity_type, entity_id, old_value, new_value)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
    newId(), ctx.businessId, ctx.userId, action, entityType, entityId,
    oldValue === undefined ? null : JSON.stringify(oldValue),
    newValue === undefined ? null : JSON.stringify(newValue)
  );
}
