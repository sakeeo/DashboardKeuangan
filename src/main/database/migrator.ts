import type Database from 'better-sqlite3';

export interface Migration { version: number; name: string; sql: string }

const files = import.meta.glob('./migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export function listMigrations(): Migration[] {
  return Object.entries(files)
    .map(([path, sql]) => {
      const m = /(\d+)_(.+)\.sql$/.exec(path);
      if (!m) throw new Error(`Nama migrasi tidak valid: ${path}`);
      return { version: Number(m[1]), name: m[2], sql };
    })
    .sort((a, b) => a.version - b.version);
}

export function runMigrations(db: Database.Database, migrations: Migration[] = listMigrations()): number {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  const done = new Set<number>(db.prepare('SELECT version FROM schema_migrations').pluck().all() as number[]);
  let applied = 0;
  for (const m of migrations) {
    if (done.has(m.version)) continue;
    db.transaction(() => {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(m.version, m.name);
    })();
    applied++;
  }
  return applied;
}
