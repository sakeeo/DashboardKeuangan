import { describe, expect, it } from 'vitest';
import { createServices } from '@main/services/container';
import { createTestDb, makeBusiness } from '../helpers/db';

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ms = <T>(fn: () => T): { ms: number; value: T } => { const t = performance.now(); const value = fn(); return { ms: performance.now() - t, value }; };

describe('kinerja laporan pada 10.000 jurnal (NFR < 500 ms)', () => {
  it('laba rugi, neraca, arus kas, neraca saldo, dan dashboard masing-masing < 500 ms', () => {
    const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const s = createServices(db);
    const ids = ['1102', '1201', '4101', '5101', '6301', '3101'].map((c) => acc[c]);
    const r = rng(7);
    const insE = db.prepare("INSERT INTO journal_entries (id, business_id, journal_number, journal_date, description, source_module) VALUES (?, ?, ?, ?, 'perf', 'MANUAL')");
    const insL = db.prepare('INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES (?, ?, ?, ?, ?)');
    db.transaction(() => {
      for (let i = 0; i < 10_000; i++) {
        const month = 1 + Math.floor(r() * 12); const day = 1 + Math.floor(r() * 28);
        const date = `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const amount = 1 + Math.floor(r() * 1_000_000);
        const a = ids[Math.floor(r() * ids.length)]; let b = ids[Math.floor(r() * ids.length)]; if (b === a) b = ids[(ids.indexOf(a) + 1) % ids.length];
        insE.run(`e${i}`, ctx.businessId, `PERF-${i}`, date);
        insL.run(`l${i}a`, `e${i}`, a, amount, 0); insL.run(`l${i}b`, `e${i}`, b, 0, amount);
      }
    })();
    const checks: [string, () => unknown][] = [
      ['laba rugi', () => s.profitLoss.getProfitAndLoss(ctx, '2026-01-01', '2026-12-31')],
      ['neraca', () => s.balanceSheet.getBalanceSheet(ctx, '2026-12-31')],
      ['arus kas', () => s.cashFlow.getCashFlow(ctx, '2026-01-01', '2026-12-31')],
      ['neraca saldo', () => s.ledger.getTrialBalance(ctx, '2026-12-31')],
      ['dashboard', () => s.dashboard.getSummary(ctx, 'tahun', '2026-11-04')]
    ];
    for (const [name, fn] of checks) {
      const t = ms(fn);
      expect(t.ms, `${name} ${t.ms.toFixed(0)} ms`).toBeLessThan(500);
    }
    expect(ms(() => s.balanceSheet.getBalanceSheet(ctx, '2026-12-31')).value.balanced).toBe(true);
  }, 60_000);
});
