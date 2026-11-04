import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { makeFileDb } from '../helpers/file-db';

const cleanups: (() => void)[] = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });

describe('INV-9 ketahanan terhadap proses mati mendadak', () => {
  it('hanya 10 jurnal ter-commit yang bertahan, berkas utuh, neraca saldo seimbang', () => {
    const f = makeFileDb(); cleanups.push(f.cleanup);
    f.db.close();
    const r = spawnSync(process.execPath, ['--import', 'tsx', join('tests', 'reliability', 'crash-child.ts'), f.file, f.ctx.businessId], { encoding: 'utf8', timeout: 90_000 });
    expect(r.status === 0).toBe(false);                       // anak mati karena SIGKILL, bukan selesai normal
    const db = new Database(f.file);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(10);
    expect(db.prepare('SELECT COUNT(*) FROM journal_lines').pluck().get()).toBe(20);
    expect(new LedgerService(db).getTrialBalance(f.ctx, '2026-12-31').balanced).toBe(true);
    db.close();
  }, 120_000);
});
