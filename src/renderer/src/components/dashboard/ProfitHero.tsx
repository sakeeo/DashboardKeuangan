import type { DashboardSummary } from '@main/services/dashboard.service';
import { describeProfit, PRESET_LABEL } from '@renderer/lib/dashboard-copy';
import { formatIDR } from '@shared/money';

export function ProfitHero({ summary }: { summary: DashboardSummary }) {
  const p = PRESET_LABEL[summary.preset];
  const d = describeProfit({ profit: summary.profit, income: summary.income, expense: summary.expense, marginPct: summary.marginPct, deltaPct: summary.deltaPct, compareLabel: p.compare });
  const badge = d.tone === 'good' ? 'bg-status-success/20 text-status-success' : d.tone === 'bad' ? 'bg-status-warning/20 text-status-warning' : 'bg-on-hero/10 text-on-hero';
  return (
    <section aria-label="Ringkasan untung" className="col-span-2 flex h-full min-w-0 flex-col justify-center rounded-lg bg-hero p-5 text-on-hero shadow-md">
      <span className={`mb-2 inline-flex w-fit rounded-full px-3 py-0.5 text-[13px] font-semibold ${badge}`}>{d.badge}</span>
      <div className="text-sm text-on-hero/75">Untung bersih {p.label}</div>
      <div className="font-mono text-[34px] font-semibold leading-tight tracking-tight">{formatIDR(summary.profit)}</div>
      <p className="line-clamp-2 text-sm text-on-hero/75">{d.sentence}</p>
    </section>
  );
}
