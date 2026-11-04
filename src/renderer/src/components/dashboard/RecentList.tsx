import type { TransactionListRow } from '@main/services/transaction.service';
import { formatIDR } from '@shared/money';

export function RecentList({ rows }: { rows: TransactionListRow[] }) {
  return (
    <section aria-labelledby="recent-t" className="rounded-lg border border-slate-border bg-surface p-6">
      <h2 id="recent-t" className="text-lg">Catatan Terakhir</h2>
      <p className="mb-3 text-sm text-slate-secondary">5 catatan terbaru</p>
      {rows.length === 0 && <p className="py-4 text-center text-slate-secondary">Belum ada catatan.</p>}
      {rows.map((r) => {
        const inc = r.type === 'INCOME' || r.type === 'CAPITAL'; const out = r.type === 'EXPENSE' || r.type === 'DRAWING';
        return (
          <div key={r.id} className="flex items-center gap-3.5 border-t border-slate-divider py-3 first:border-t-0">
            <div className="min-w-0 flex-1"><b className="block truncate text-[15px] font-semibold">{r.description ?? r.number}</b><small className="text-[13px] text-slate-secondary">{r.date} · {r.accountLabel}</small></div>
            <span className={`whitespace-nowrap font-mono text-[15px] ${inc ? 'text-sage-dark' : out ? 'text-status-error' : 'text-navy'}`}>{inc ? formatIDR(r.amount, { showSign: true }) : out ? formatIDR(-r.amount) : formatIDR(r.amount)}</span>
          </div>
        );
      })}
    </section>
  );
}
