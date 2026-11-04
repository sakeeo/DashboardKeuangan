import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import type { DashboardSummary } from '@main/services/dashboard.service';
import { trendInsight } from '@renderer/lib/dashboard-copy';
import { formatIDR } from '@shared/money';

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function TrendChart({ trend }: { trend: DashboardSummary['trend'] }) {
  const data = trend.map((t) => ({ name: SHORT[Number(t.month.slice(5, 7)) - 1], 'Uang masuk': t.income, 'Uang keluar': t.expense }));
  const insight = trendInsight(trend);
  const last = trend.at(-1);
  return (
    <section aria-labelledby="trend-t" className="rounded-lg border border-line bg-surface p-6">
      <h2 id="trend-t" className="text-lg">Uang Masuk vs Keluar</h2>
      <p className="mb-3 text-sm text-fg-muted">6 bulan terakhir</p>
      <div className="mb-3 flex gap-5 text-sm text-fg-subtle">
        <span><i className="mr-1.5 inline-block h-3 w-3 rounded-sm bg-accent align-[-1px]" />Uang masuk</span>
        <span><i className="mr-1.5 inline-block h-3 w-3 rounded-sm bg-line align-[-1px]" />Uang keluar</span>
      </div>
      <div role="img" aria-label={last ? `Grafik batang uang masuk dan keluar enam bulan. Bulan terakhir uang masuk ${formatIDR(last.income)}, uang keluar ${formatIDR(last.expense)}.` : 'Grafik kosong'}>
        <ResponsiveContainer width="100%" height={210}>
          <BarChart data={data} barGap={4}>
            <CartesianGrid vertical={false} stroke="rgb(var(--c-divider))" />
            <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "rgb(var(--c-line))" }} />
            <Tooltip formatter={(v) => formatIDR(Number(v))} />
            <Bar dataKey="Uang masuk" fill="rgb(var(--c-accent))" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Uang keluar" fill="rgb(var(--c-line))" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {insight && <p className="mt-3 rounded-md bg-background px-3.5 py-2.5 text-sm text-fg-subtle">↗ {insight}</p>}
    </section>
  );
}
