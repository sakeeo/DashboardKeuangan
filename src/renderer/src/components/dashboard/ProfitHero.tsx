import type { DashboardSummary } from '@main/services/dashboard.service';
import { describeProfit, PRESET_LABEL } from '@renderer/lib/dashboard-copy';
import { formatIDR } from '@shared/money';

export function ProfitHero({ summary }: { summary: DashboardSummary }) {
  const p = PRESET_LABEL[summary.preset];
  const d = describeProfit({ profit: summary.profit, income: summary.income, expense: summary.expense, marginPct: summary.marginPct, deltaPct: summary.deltaPct, compareLabel: p.compare });
  const badge = d.tone === 'good' ? 'bg-status-success/20 text-status-success' : d.tone === 'bad' ? 'bg-status-warning/20 text-status-warning' : 'bg-on-hero/10 text-on-hero';
  return (
    <section aria-label="Ringkasan untung" className="mb-6 grid grid-cols-1 items-center gap-8 rounded-lg bg-hero p-8 text-on-hero shadow-md lg:grid-cols-[1.25fr_1fr]">
      <div>
        <span className={`mb-3.5 inline-flex rounded-full px-3 py-1 text-[13px] font-semibold ${badge}`}>{d.badge}</span>
        <div className="text-[15px] text-on-hero/75">Untung bersih {p.label}</div>
        <div className="my-1 mb-2 font-mono text-[42px] font-semibold leading-tight tracking-tight">{formatIDR(summary.profit)}</div>
        <p className="max-w-[46ch] text-[15px] text-on-hero/75">{d.sentence}</p>
      </div>
      <div className="grid gap-3">
        <div className="flex items-center justify-between rounded-md bg-on-hero/10 px-4 py-3.5"><span className="text-sm text-on-hero/75">↑ Uang masuk</span><b className="font-mono text-lg font-medium text-status-success">{formatIDR(summary.income)}</b></div>
        <div className="flex items-center justify-between rounded-md bg-on-hero/10 px-4 py-3.5"><span className="text-sm text-on-hero/75">↓ Uang keluar</span><b className="font-mono text-lg font-medium text-status-error">{formatIDR(summary.expense)}</b></div>
      </div>
    </section>
  );
}
