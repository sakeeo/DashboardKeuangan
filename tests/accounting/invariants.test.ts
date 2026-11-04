import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { ReversalService } from '@main/services/accounting/reversal.service';
import type { JournalLineInput } from '@shared/types';
import { createTestDb, makeBusiness } from '../helpers/db';

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('invarian akuntansi pada data acak', () => {
  it('200 jurnal acak + 50 pembalikan tetap memenuhi INV-1/2/3/5', () => {
    const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
    const engine = new AccountingEngine(db); const reversal = new ReversalService(db, engine); const ledger = new LedgerService(db);
    const ids = ['1102', '1201', '4101', '5101', '6301', '3101'].map((c) => acc[c]);
    const r = rng(20260101);
    const pick = () => ids[Math.floor(r() * ids.length)];
    const randomBalanced = (): JournalLineInput[] => {
      const total = 2 + Math.floor(r() * 9_999_998);
      const split = (n: number) => { if (n === 1) return [total]; const a = 1 + Math.floor(r() * (total - 1)); return [a, total - a]; };
      return [
        ...split(1 + Math.floor(r() * 2)).map((v) => ({ accountId: pick(), debit: v, credit: 0 })),
        ...split(1 + Math.floor(r() * 2)).map((v) => ({ accountId: pick(), debit: 0, credit: v }))
      ];
    };
    const posted: string[] = []; const dates = new Map<string, string>();
    for (let i = 0; i < 200; i++) {
      const date = `2026-0${1 + Math.floor(r() * 3)}-${10 + Math.floor(r() * 15)}`;
      const p = engine.post({ businessId: ctx.businessId, date, description: `acak ${i}`, sourceModule: 'MANUAL' }, randomBalanced());
      posted.push(p.id); dates.set(p.id, date);
    }
    const reversed: { orig: string; rev: string }[] = [];
    for (let i = 0; i < 50; i++) {
      const orig = posted[i * 4];
      const res = reversal.reverseJournalEntry(ctx, orig, 'uji', dates.get(orig)!);
      reversed.push({ orig, rev: res.reversalId });
    }
    const q = (sql: string) => db.prepare(sql).pluck().get() as number;
    expect(q('SELECT COUNT(*) FROM (SELECT 1 FROM journal_lines GROUP BY journal_entry_id HAVING SUM(debit) <> SUM(credit))')).toBe(0);   // INV-1
    expect(q('SELECT COUNT(*) FROM (SELECT 1 FROM journal_lines GROUP BY journal_entry_id HAVING COUNT(*) < 2)')).toBe(0);                 // INV-2
    expect(q('SELECT COUNT(*) FROM journal_lines WHERE debit < 0 OR credit < 0')).toBe(0);                                                  // INV-3
    for (const { orig, rev } of reversed) {                                                                                                  // INV-5
      const rows = db.prepare(`SELECT account_id, SUM(debit) - SUM(credit) AS net FROM journal_lines WHERE journal_entry_id IN (?, ?) GROUP BY account_id`).all(orig, rev) as { net: number }[];
      expect(rows.every((x) => x.net === 0)).toBe(true);
    }
    const tb = ledger.getTrialBalance(ctx, '2026-12-31');
    expect(tb.balanced).toBe(true);
    expect(tb.totalDebit).toBe(tb.totalCredit);
  });
});
