import type { TransactionListRow } from '@main/services/transaction.service';
import { useFitRows } from '@renderer/hooks/useFitRows';
import { useNav } from '@renderer/stores/nav';
import { formatIDR } from '@shared/money';

const ROW_H = 56;
const RESERVED = 64;

export function RecentTransactions({ rows: items }: { rows: TransactionListRow[] }) {
  const { ref, rows } = useFitRows(ROW_H, RESERVED, 3);
  const shown = items.slice(0, Math.min(7, rows));
  return (
    <section ref={ref} aria-labelledby="recent-t" className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface p-4">
      <div className="flex shrink-0 items-center justify-between">
        <h2 id="recent-t" className="text-base">Catatan Terakhir</h2>
        <button type="button" onClick={() => useNav.getState().setPage('transactions')} className="text-sm font-semibold text-accent-fg hover:underline">Lihat Semua</button>
      </div>
      {items.length === 0 && <p className="py-6 text-center text-sm text-fg-muted">Belum ada catatan.</p>}
      <div className="min-h-0 flex-1 overflow-hidden">
        {shown.map((r) => {
          const inc = r.type === 'INCOME' || r.type === 'CAPITAL'; const out = r.type === 'EXPENSE' || r.type === 'DRAWING';
          const meta = [r.date, r.categoryName, r.accountLabel].filter(Boolean).join(' · ');
          return (
            <div key={r.id} className="flex items-center gap-3 border-t border-divider first:border-t-0" style={{ height: ROW_H }}>
              <div className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold">{r.description ?? r.number}</b><small className="block truncate text-xs text-fg-muted">{meta}</small></div>
              <span className={`whitespace-nowrap text-sm font-semibold tabular-nums ${inc ? 'text-accent-fg' : out ? 'text-status-error-fg' : 'text-fg'}`}>{inc ? formatIDR(r.amount, { showSign: true }) : out ? formatIDR(-r.amount) : formatIDR(r.amount)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
