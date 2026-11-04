import type { DashboardSummary } from '@main/services/dashboard.service';
import { formatIDR } from '@shared/money';
import { CashCard } from './CashCard';
import { ProfitHero } from './ProfitHero';

function Tile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <section aria-label={label} className="flex h-full min-w-0 flex-col justify-center rounded-lg border border-line bg-surface p-4">
      <span className="text-sm font-semibold text-fg-muted">{label}</span>
      <b className={`font-mono text-[22px] font-semibold ${tone}`}>{value}</b>
    </section>
  );
}

export function KpiStrip({ summary }: { summary: DashboardSummary }) {
  return (
    <div className="grid shrink-0 grid-cols-5 gap-3" style={{ height: 150 }}>
      <ProfitHero summary={summary} />
      <div className="grid min-h-0 grid-rows-2 gap-3">
        <Tile label="↑ Uang masuk" value={formatIDR(summary.income)} tone="text-accent-fg" />
        <Tile label="↓ Uang keluar" value={formatIDR(summary.expense)} tone="text-status-error-fg" />
      </div>
      <CashCard cash={summary.cash} />
    </div>
  );
}
