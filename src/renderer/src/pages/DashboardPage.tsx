import { useEffect, useState } from 'react';
import { Scale, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import type { DashboardSummary } from '@main/services/dashboard.service';
import { AttentionPanel } from '@renderer/components/dashboard/AttentionPanel';
import { DashboardHeader } from '@renderer/components/dashboard/DashboardHeader';
import { FinancialChart } from '@renderer/components/dashboard/FinancialChart';
import { FinancialSummaryCard } from '@renderer/components/dashboard/FinancialSummaryCard';
import { RecentTransactions } from '@renderer/components/dashboard/RecentTransactions';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { call } from '@renderer/lib/api';
import { describeProfit, PRESET_LABEL, type DashboardPreset } from '@renderer/lib/dashboard-copy';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

export function DashboardPage() {
  const version = useDataVersion((s) => s.version);
  const [preset, setPreset] = useState<DashboardPreset>('bulan');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { void call('business:getProfile').then((p) => setName(p?.name ?? '')); }, []);
  useEffect(() => {
    let alive = true;
    call('dashboard:getSummary', { preset }).then((s) => { if (alive) { setSummary(s); setError(null); } }).catch((e: Error) => alive && setError(e.message));
    return () => { alive = false; };
  }, [preset, version]);

  const p = PRESET_LABEL[preset];
  const d = summary ? describeProfit({ profit: summary.profit, income: summary.income, expense: summary.expense, marginPct: summary.marginPct, deltaPct: summary.deltaPct, compareLabel: p.compare }) : null;
  const header = <DashboardHeader name={name} preset={preset} range={summary?.range ?? null} onPreset={setPreset} />;
  return (
    <PageContainer title="Beranda" header={header} fit>
      {error && <p role="alert" className="mb-2 text-status-error-fg">{error}</p>}
      {summary && d && (
        <div className="flex flex-col gap-3 lg:h-full lg:min-h-0">
          <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
            <FinancialSummaryCard label="Saldo Saat Ini" value={formatIDR(summary.cash.total)} icon={Wallet} emphasis
              hint={`Semua kas dan rekening (${summary.cash.accounts.length}), tidak berubah menurut periode`} />
            <FinancialSummaryCard label="Uang Masuk" value={formatIDR(summary.income)} tone="positive" icon={TrendingUp} hint={`Pemasukan ${p.label}`} />
            <FinancialSummaryCard label="Uang Keluar" value={formatIDR(summary.expense)} tone="negative" icon={TrendingDown} hint={`Pengeluaran ${p.label}`} />
            <FinancialSummaryCard ariaLabel="Ringkasan untung" label={summary.profit < 0 ? 'Rugi Bersih' : 'Untung Bersih'} value={formatIDR(summary.profit)}
              tone={summary.profit < 0 ? 'negative' : summary.profit > 0 ? 'positive' : 'neutral'} icon={Scale} hint={d.sentence} />
          </div>
          <div className="grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
            <div className="flex min-h-0 flex-col gap-3 lg:col-span-7">
              <div className="min-h-[240px] lg:min-h-0 lg:flex-1"><FinancialChart series={summary.series} preset={preset} /></div>
              <AttentionPanel items={summary.attention} budgetAlerts={summary.budgetAlerts} />
            </div>
            <div className="min-h-[300px] lg:col-span-5 lg:min-h-0"><RecentTransactions rows={summary.recent} /></div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
