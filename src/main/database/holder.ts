import type Database from 'better-sqlite3';
import { openDatabase } from './connection';

/** Memegang koneksi tunggal agar bisa ditutup dan dibuka ulang saat pemulihan. */
export class DbHolder {
  private current: Database.Database | null = null;
  constructor(readonly file: string) {}

  get db(): Database.Database {
    if (!this.current) this.current = openDatabase(this.file);
    return this.current;
  }
  close(): void {
    if (this.current) { try { this.current.close(); } catch { /* sudah tertutup */ } this.current = null; }
  }
  reopen(): Database.Database {
    this.close();
    this.current = openDatabase(this.file);
    return this.current;
  }
}
