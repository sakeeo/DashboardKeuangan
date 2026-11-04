import { useEffect, useState } from 'react';
import type { DashboardSummary } from '@main/services/dashboard.service';
import { AttentionPanel } from '@renderer/components/dashboard/AttentionPanel';
import { DashboardHeader } from '@renderer/components/dashboard/DashboardHeader';
import { FinancialChart } from '@renderer/components/dashboard/FinancialChart';
import { FinancialSummaryCard } from '@renderer/components/dashboard/FinancialSummaryCard';
import { Chip, HeroCard, HeroField, StepBar } from '@renderer/components/dashboard/HeroCard';
import { RecentTransactions } from '@renderer/components/dashboard/RecentTransactions';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { call } from '@renderer/lib/api';
import { describeProfit, PRESET_LABEL, type DashboardPreset } from '@renderer/lib/dashboard-copy';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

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

  // Sebaran saldo: dua rekening terbesar + sisanya (hanya saldo positif).
  const accounts = summary ? [...summary.cash.accounts].filter((a) => a.balance > 0).sort((a, b) => b.balance - a.balance) : [];
  const positiveTotal = accounts.reduce((s, a) => s + a.balance, 0);
  const [first, second] = accounts;
  const restBalance = positiveTotal - (first?.balance ?? 0) - (second?.balance ?? 0);
  const chipTone = ['success', 'warning', 'info', 'info'] as const;

  const profitPct = summary ? Math.max(0, Math.min(100, summary.marginPct)) : 0;
  const incomeBars = summary?.series.map((t) => t.income) ?? [];
  const expenseBars = summary?.series.map((t) => t.expense) ?? [];
  const loss = !!summary && summary.profit < 0;

  return (
    <PageContainer title="Beranda" header={header} fit>
      {error && <p role="alert" className="mb-2 text-status-error-fg">{error}</p>}
      {summary && d && (
        <div className="flex flex-col gap-4 pb-1">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <HeroCard ariaLabel="Saldo Saat Ini" tone="blue" meta={[`${summary.cash.accounts.length} Kas & Rekening`, 'Semua periode']} dot={{ tone: 'ok', title: 'Saldo tidak berubah menurut periode' }}
              title="Saldo Saat Ini" value={formatIDR(summary.cash.total)} description={`Semua kas dan rekening (${summary.cash.accounts.length}), tidak berubah menurut periode`}>
              <HeroField label="Sebaran Saldo">
                {positiveTotal > 0
                  ? <StepBar title={`${first.name} ${pct(first.balance, positiveTotal)}%${second ? `, ${second.name} ${pct(second.balance, positiveTotal)}%` : ''}`}
                      steps={[{ value: first.balance, label: `${pct(first.balance, positiveTotal)}%`, tone: 'success' }, { value: second?.balance ?? 0, label: `${pct(second?.balance ?? 0, positiveTotal)}%`, tone: 'warning' }, { value: restBalance, label: `${pct(restBalance, positiveTotal)}%`, tone: 'line' }]} />
                  : <span className="text-[13px] text-fg-muted">Belum ada saldo</span>}
              </HeroField>
              <HeroField label="Rekening">
                <div className="flex flex-wrap gap-[3px]">
                  {summary.cash.accounts.slice(0, 4).map((a, i) => <Chip key={a.id} tone={chipTone[i]} title={a.name}>{a.name.charAt(0).toUpperCase()}</Chip>)}
                  {summary.cash.accounts.length > 4 && <Chip tone="info">+{summary.cash.accounts.length - 4}</Chip>}
                </div>
              </HeroField>
              <HeroField label="Terbesar"><span className="whitespace-nowrap text-[13px] font-bold">{first?.name ?? '—'}</span></HeroField>
            </HeroCard>

            <HeroCard ariaLabel="Ringkasan untung" tone="green" meta={[p.label.charAt(0).toUpperCase() + p.label.slice(1), `Margin ${summary.marginPct}%`]}
              dot={loss ? { tone: 'late', title: 'Rugi' } : { tone: 'ok', title: summary.profit === 0 ? 'Impas' : 'Masih untung' }}
              title={loss ? 'Rugi Bersih' : 'Untung Bersih'} value={formatIDR(summary.profit)} valueClass={loss ? 'text-status-error-fg' : summary.profit > 0 ? 'text-status-success-fg' : ''} description={d.sentence}>
              <HeroField label="Porsi Uang Masuk">
                {summary.income > 0
                  ? <StepBar title={`${profitPct}% jadi untung, ${100 - profitPct}% untuk uang keluar`}
                      steps={[{ value: profitPct, label: `${profitPct}`, tone: 'success' }, { value: 100 - profitPct, label: `${100 - profitPct}`, tone: 'error' }]} />
                  : <span className="text-[13px] text-fg-muted">Belum ada uang masuk</span>}
              </HeroField>
              <HeroField label={`Dibanding ${p.compare}`}>
                {summary.deltaPct === null ? <span className="text-[13px] text-fg-muted">—</span> : <Chip tone={summary.deltaPct >= 0 ? 'success' : 'error'}>{summary.deltaPct >= 0 ? '+' : '−'}{Math.abs(summary.deltaPct)}%</Chip>}
              </HeroField>
              <HeroField label="Keluar"><span className="whitespace-nowrap text-[13px] font-bold tabular-nums">{formatIDR(summary.expense)}</span></HeroField>
            </HeroCard>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <section aria-labelledby="period-t">
              <h2 id="period-t" className="mb-2.5 ml-1 mt-[18px] text-lg">{p.label.charAt(0).toUpperCase() + p.label.slice(1)}</h2>
              <div className="grid grid-cols-2 gap-4">
                <FinancialSummaryCard label="Uang Masuk" value={formatIDR(summary.income)} tone="positive" thumb="teal" hint={`Pemasukan ${p.label}`} bars={incomeBars} />
                <FinancialSummaryCard label="Uang Keluar" value={formatIDR(summary.expense)} tone="negative" thumb="coral" hint={`Pengeluaran ${p.label}`} bars={expenseBars} />
              </div>
            </section>
            <AttentionPanel items={summary.attention} budgetAlerts={summary.budgetAlerts} />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="h-[360px] xl:h-[440px]"><FinancialChart series={summary.series} preset={preset} /></div>
            <div className="h-[360px] xl:h-[440px]"><RecentTransactions rows={summary.recent} /></div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
