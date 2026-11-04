import type { TransactionListRow } from '@main/services/transaction.service';
import { useFitRows } from '@renderer/hooks/useFitRows';
import { useNav } from '@renderer/stores/nav';
import { formatIDR } from '@shared/money';

const ROW_H = 52;
const RESERVED = 76 + 28;

export function RecentList({ rows: items }: { rows: TransactionListRow[] }) {
  const { ref, rows } = useFitRows(ROW_H, RESERVED);
  const shown = items.slice(0, rows);
  const rest = items.length - shown.length;
  return (
    <section ref={ref} aria-labelledby="recent-t" className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-line bg-surface p-4">
      <h2 id="recent-t" className="text-base">Catatan Terakhir</h2>
      <p className="mb-2 text-[13px] text-fg-muted">Catatan terbaru</p>
      {items.length === 0 && <p className="py-4 text-center text-fg-muted">Belum ada catatan.</p>}
      <div className="min-h-0 flex-1 overflow-hidden">
        {shown.map((r) => {
          const inc = r.type === 'INCOME' || r.type === 'CAPITAL'; const out = r.type === 'EXPENSE' || r.type === 'DRAWING';
          return (
            <div key={r.id} className="flex items-center gap-3 border-t border-divider first:border-t-0" style={{ height: ROW_H }}>
              <div className="min-w-0 flex-1"><b className="block truncate text-[15px] font-semibold">{r.description ?? r.number}</b><small className="text-[13px] text-fg-muted">{r.date} · {r.accountLabel}</small></div>
              <span className={`whitespace-nowrap font-mono text-[14px] ${inc ? 'text-accent-fg' : out ? 'text-status-error-fg' : 'text-fg'}`}>{inc ? formatIDR(r.amount, { showSign: true }) : out ? formatIDR(-r.amount) : formatIDR(r.amount)}</span>
            </div>
          );
        })}
      </div>
      {rest > 0 && <button type="button" onClick={() => useNav.getState().setPage('transactions')} className="mt-1 w-fit text-sm font-semibold underline">+{rest} lainnya</button>}
    </section>
  );
}
