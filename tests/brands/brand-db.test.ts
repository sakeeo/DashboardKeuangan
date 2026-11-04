import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase } from '@main/database/connection';
import { setBusinessNameInFile } from '@main/services/brands/brand-db';
import { makeFileDb } from '../helpers/file-db';

describe('setBusinessNameInFile', () => {
  const made: ReturnType<typeof makeFileDb>[] = [];
  afterEach(() => { for (const m of made.splice(0)) m.cleanup(); });

  it('mengubah businesses.name pada berkas DB', () => {
    const t = makeFileDb(); made.push(t);
    t.db.close();
    setBusinessNameInFile(t.file, 'Kopi Senja');
    const db = openDatabase(t.file);
    expect(db.prepare('SELECT name FROM businesses').pluck().get()).toBe('Kopi Senja');
    db.close();
  });
  it('berkas belum ada: tidak melakukan apa-apa', () => {
    const t = makeFileDb(); made.push(t);
    const missing = join(t.dir, 'tidak-ada', 'kerabat_finance.db');
    setBusinessNameInFile(missing, 'X');
    expect(existsSync(missing)).toBe(false);
  });
});
