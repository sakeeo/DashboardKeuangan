import type { DashboardSummary } from '@main/services/dashboard.service';
import { formatIDR } from '@shared/money';

const MAX = 3;

export function CashCard({ cash }: { cash: DashboardSummary['cash'] }) {
  const shown = cash.accounts.slice(0, MAX);
  const rest = cash.accounts.length - shown.length;
  return (
    <section aria-labelledby="cash-t" className="flex h-full min-w-0 flex-col rounded-lg border border-line bg-surface p-4">
      <h2 id="cash-t" className="text-sm font-semibold text-fg-muted">Uang Anda Sekarang</h2>
      <p className="mb-1 font-mono text-[22px] font-semibold">{formatIDR(cash.total)}</p>
      <div className="min-h-0 flex-1 overflow-hidden">
        {shown.map((a) => (
          <div key={a.id} className="flex items-center justify-between gap-2 text-[13px]"><span className="truncate text-fg-muted">{a.name}</span><span className="font-mono">{formatIDR(a.balance)}</span></div>
        ))}
        {rest > 0 && <p className="text-[13px] text-fg-muted">+{rest} lagi</p>}
      </div>
    </section>
  );
}
