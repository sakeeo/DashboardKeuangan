import { existsSync } from 'node:fs';
import { openDatabase } from '@main/database/connection';

/** Mengubah nama usaha pada DB brand yang sedang tidak dipakai; berkas yang belum ada dilewati. */
export function setBusinessNameInFile(file: string, name: string): void {
  if (!existsSync(file)) return;
  const db = openDatabase(file);
  try { db.prepare('UPDATE businesses SET name = ?').run(name); } finally { db.close(); }
}
