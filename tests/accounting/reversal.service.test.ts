import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { PeriodService } from '@main/services/accounting/period.service';
import { ReversalService } from '@main/services/accounting/reversal.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const engine = new AccountingEngine(db);
  const orig = engine.post({ businessId: ctx.businessId, date: '2026-01-10', description: 'TRX-001', sourceModule: 'MANUAL' },
    [{ accountId: acc['1102'], debit: 750_000, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 750_000 }]);
  return { db, ctx, acc, orig, svc: new ReversalService(db, engine) };
}

describe('ReversalService', () => {
  it('1.3 + INV-5: membalik baris, net nol, tertaut, dan teraudit', () => {
    const { db, ctx, acc, orig, svc } = setup();
    const r = svc.reverseJournalEntry(ctx, orig.id, 'Salah input', '2026-01-11');
    expect(db.prepare('SELECT status FROM journal_entries WHERE id=?').pluck().get(orig.id)).toBe('REVERSED');
    expect(db.prepare('SELECT status FROM journal_entries WHERE id=?').pluck().get(r.reversalId)).toBe('POSTED');
    const lines = db.prepare('SELECT account_id, debit, credit FROM journal_lines WHERE journal_entry_id=? ORDER BY rowid').all(r.reversalId);
    expect(lines).toEqual([{ account_id: acc['1102'], debit: 0, credit: 750_000 }, { account_id: acc['4101'], debit: 750_000, credit: 0 }]);
    const m = getMovements(db, ctx.businessId, null, '2026-01-31');
    for (const code of ['1102', '4101']) {
      const row = m.find((x) => x.code === code)!;
      expect(row.debit - row.credit).toBe(0);
    }
    expect(db.prepare('SELECT COUNT(*) FROM journal_entry_reversals WHERE original_journal_id=? AND reversal_journal_id=?').pluck().get(orig.id, r.reversalId)).toBe(1);
    expect(db.prepare("SELECT COUNT(*) FROM audit_logs WHERE action='REVERSE' AND entity_id=?").pluck().get(orig.id)).toBe(1);
  });
  it('menolak pembalikan ganda dan pembalikan atas jurnal pembalik', () => {
    const { ctx, orig, svc } = setup();
    const r = svc.reverseJournalEntry(ctx, orig.id, 'x', '2026-01-11');
    expectCode(() => svc.reverseJournalEntry(ctx, orig.id, 'lagi', '2026-01-12'), 'ALREADY_REVERSED');
    expectCode(() => svc.reverseJournalEntry(ctx, r.reversalId, 'balik pembalik', '2026-01-12'), 'NOT_REVERSIBLE');
  });
  it('alasan kosong ditolak; jurnal tak dikenal NOT_FOUND', () => {
    const { ctx, orig, svc } = setup();
    expectCode(() => svc.reverseJournalEntry(ctx, orig.id, '  ', '2026-01-11'), 'VALIDATION_ERROR');
    expectCode(() => svc.reverseJournalEntry(ctx, 'tidak-ada', 'x', '2026-01-11'), 'NOT_FOUND');
  });
  it('periode pembalikan terkunci: tidak ada yang berubah', () => {
    const { db, ctx, orig, svc } = setup();
    new PeriodService(db).lock(ctx, '2026-02');
    expectCode(() => svc.reverseJournalEntry(ctx, orig.id, 'x', '2026-02-05'), 'PERIOD_LOCKED');
    expect(db.prepare('SELECT status FROM journal_entries WHERE id=?').pluck().get(orig.id)).toBe('POSTED');
    expect(db.prepare('SELECT COUNT(*) FROM journal_entry_reversals').pluck().get()).toBe(0);
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(1);
  });
  it('jurnal asli di periode terkunci tetap bisa dibalik ke periode terbuka', () => {
    const { db, ctx, orig, svc } = setup();
    new PeriodService(db).lock(ctx, '2026-01');
    expect(() => svc.reverseJournalEntry(ctx, orig.id, 'koreksi', '2026-02-01')).not.toThrow();
  });
});
