import { ArrowDown, ArrowUp } from 'lucide-react';
import type { TransactionListRow } from '@main/services/transaction.service';
import { useFitRows } from '@renderer/hooks/useFitRows';
import { useNav } from '@renderer/stores/nav';
import { formatIDR } from '@shared/money';

const ROW_H = 58;
const RESERVED = 64;

/** Catatan Terakhir Design System v2 (bagian 7.8). */
export function RecentTransactions({ rows: items }: { rows: TransactionListRow[] }) {
  const { ref, rows } = useFitRows(ROW_H, RESERVED, 3);
  const shown = items.slice(0, Math.min(7, rows));
  return (
    <section ref={ref} aria-labelledby="recent-t" className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="mb-2 flex shrink-0 items-center justify-between">
        <h2 id="recent-t" className="text-[15px]">Catatan Terakhir</h2>
        <button type="button" onClick={() => useNav.getState().setPage('transactions')} className="text-[12.5px] font-semibold text-accent-fg hover:underline">Lihat Semua</button>
      </div>
      {items.length === 0 && <p className="py-6 text-center text-sm text-fg-muted">Belum ada catatan.</p>}
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
        {shown.map((r) => {
          const inc = r.type === 'INCOME' || r.type === 'CAPITAL'; const out = r.type === 'EXPENSE' || r.type === 'DRAWING';
          const meta = [r.date, r.categoryName, r.accountLabel].filter(Boolean).join(' · ');
          return (
            <div key={r.id} className="flex items-center gap-2.5 rounded-md bg-surface-2 px-2.5 py-2">
              <span aria-hidden="true" className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-md ${inc ? 'bg-status-success/15 text-status-success-fg' : out ? 'bg-status-error/15 text-status-error-fg' : 'bg-ctl text-ctl-fg'}`}>
                {out ? <ArrowDown size={15} /> : <ArrowUp size={15} />}
              </span>
              <div className="min-w-0 flex-1"><b className="block truncate text-[13.5px] font-semibold">{r.description ?? r.number}</b><small className="block truncate text-[11.5px] text-fg-muted">{meta}</small></div>
              <span className={`whitespace-nowrap text-[13.5px] font-bold tabular-nums ${inc ? 'text-status-success-fg' : out ? 'text-status-error-fg' : 'text-fg'}`}>{inc ? formatIDR(r.amount, { showSign: true }) : out ? formatIDR(-r.amount) : formatIDR(r.amount)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
