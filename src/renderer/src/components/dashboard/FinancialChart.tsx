import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import type { DashboardSummary } from '@main/services/dashboard.service';
import type { DashboardPreset } from '@renderer/lib/dashboard-copy';
import { formatIDR } from '@shared/money';

const SUBTITLE: Record<DashboardPreset, string> = {
  hari: 'Hari ini dan 6 hari sebelumnya', minggu: 'Minggu ini, per hari', bulan: 'Bulan ini, per hari', tahun: 'Tahun ini, per bulan'
};

export function FinancialChart({ series, preset }: { series: DashboardSummary['series']; preset: DashboardPreset }) {
  const data = series.map((t) => ({ name: t.label, 'Uang masuk': t.income, 'Uang keluar': t.expense }));
  const empty = series.every((t) => t.income === 0 && t.expense === 0);
  const totalIn = series.reduce((s, t) => s + t.income, 0); const totalOut = series.reduce((s, t) => s + t.expense, 0);
  return (
    <section aria-labelledby="chart-t" className="flex h-full min-h-0 flex-col rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div><h2 id="chart-t" className="text-[15px]">Uang Masuk vs Keluar</h2><p className="text-[12.5px] text-fg-muted">{SUBTITLE[preset]}</p></div>
        <div className="flex gap-3.5 text-xs text-fg-muted">
          <span><i className="mr-1.5 inline-block h-[9px] w-[9px] rounded-sm bg-status-success" />Uang masuk</span>
          <span><i className="mr-1.5 inline-block h-[9px] w-[9px] rounded-sm bg-status-error" />Uang keluar</span>
        </div>
      </div>
      {empty ? (
        <div className="grid min-h-0 flex-1 place-items-center text-center text-fg-muted">
          <div><b className="block text-fg-subtle">Belum ada data pada periode ini</b><span className="text-sm">Catat uang masuk atau uang keluar agar grafik muncul.</span></div>
        </div>
      ) : (
        <div className="mt-2 min-h-0 flex-1" role="img"
          aria-label={`Grafik batang uang masuk dan keluar. Total uang masuk ${formatIDR(totalIn)}, total uang keluar ${formatIDR(totalOut)}.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barGap={2} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgb(var(--c-divider))" />
              <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: 'rgb(var(--c-line))' }} interval="preserveStartEnd" minTickGap={14} tick={{ fill: 'rgb(var(--c-fg-muted))', fontSize: 11 }} />
              <Tooltip cursor={{ fill: 'rgb(var(--c-surface-2) / 0.5)' }} formatter={(v) => formatIDR(Number(v))}
                contentStyle={{ background: 'rgb(var(--c-surface))', border: '1px solid rgb(var(--c-line))', borderRadius: 12, color: 'rgb(var(--c-fg))' }}
                labelStyle={{ color: 'rgb(var(--c-fg-muted))' }} />
              <Bar dataKey="Uang masuk" fill="rgb(var(--c-success))" radius={[3, 3, 0, 0]} maxBarSize={22} />
              <Bar dataKey="Uang keluar" fill="rgb(var(--c-error))" radius={[3, 3, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
