import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { runMigrations, type Migration } from '@main/database/migrator';
import { openDatabase } from '@main/database/connection';

const fake: Migration[] = [
  { version: 1, name: 'a', sql: 'CREATE TABLE a (id INTEGER PRIMARY KEY);' },
  { version: 2, name: 'b', sql: 'CREATE TABLE b (id INTEGER PRIMARY KEY);' }
];

describe('migrator', () => {
  it('menjalankan migrasi berurutan dan idempoten', () => {
    const db = new Database(':memory:');
    expect(runMigrations(db, fake)).toBe(2);
    expect(runMigrations(db, fake)).toBe(0);
    const versions = db.prepare('SELECT version FROM schema_migrations ORDER BY version').pluck().all();
    expect(versions).toEqual([1, 2]);
  });

  it('membatalkan migrasi yang gagal tanpa mencatat versinya', () => {
    const db = new Database(':memory:');
    const bad: Migration[] = [{ version: 1, name: 'bad', sql: 'CREATE TABLE x (id INTEGER); SELEKT 1;' }];
    expect(() => runMigrations(db, bad)).toThrow();
    expect(db.prepare('SELECT COUNT(*) FROM schema_migrations').pluck().get()).toBe(0);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name='x'").get()).toBeUndefined();
  });

  it('openDatabase mengaktifkan foreign_keys', () => {
    const db = openDatabase(':memory:');
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
  });
});
