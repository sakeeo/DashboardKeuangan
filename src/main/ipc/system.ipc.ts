import type Database from 'better-sqlite3';
import type { Register } from './router';

export function registerSystem(register: Register, db: Database.Database): void {
  register('system:getSchemaVersion', () => ({
    version: db.prepare('SELECT COALESCE(MAX(version), 0) FROM schema_migrations').pluck().get() as number,
    tableCount: db.prepare("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").pluck().get() as number
  }));
}
