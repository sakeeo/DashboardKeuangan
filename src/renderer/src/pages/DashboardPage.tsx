import { useEffect, useState } from 'react';
import type { DashboardSummary } from '@main/services/dashboard.service';
import { AttentionList } from '@renderer/components/dashboard/AttentionList';
import { CashCard } from '@renderer/components/dashboard/CashCard';
import { PeriodSegment } from '@renderer/components/dashboard/PeriodSegment';
import { ProfitHero } from '@renderer/components/dashboard/ProfitHero';
import { RecentList } from '@renderer/components/dashboard/RecentList';
import { TrendChart } from '@renderer/components/dashboard/TrendChart';
import { call } from '@renderer/lib/api';
import { greeting, type DashboardPreset } from '@renderer/lib/dashboard-copy';
import { openQuickEntry } from '@renderer/lib/quick-entry';
import { useDataVersion } from '@renderer/stores/data';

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

  const big = 'flex min-h-[60px] items-center gap-3.5 rounded-md px-6 text-left text-[17px] font-semibold';
  return (
    <main className="flex-1 overflow-y-auto p-8">
      <div className="mx-auto max-w-[1180px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] tracking-tight">{greeting(new Date().getHours(), name || 'Pemilik usaha')}</h1>
            <p className="text-slate-secondary">Ini kondisi usaha Anda saat ini.</p>
          </div>
          <PeriodSegment value={preset} onChange={setPreset} />
        </div>
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <button type="button" onClick={() => openQuickEntry('in')} className={`${big} bg-sage text-white hover:bg-sage-dark`}>
            <span aria-hidden="true">↑</span><span>Catat Uang Masuk <kbd className="ml-1 rounded bg-white/20 px-1.5 text-xs">F2</kbd><small className="block text-[13px] font-normal opacity-85">Penjualan, pembayaran dari pelanggan</small></span>
          </button>
          <button type="button" onClick={() => openQuickEntry('out')} className={`${big} border border-slate-border bg-surface hover:border-navy`}>
            <span aria-hidden="true">↓</span><span>Catat Uang Keluar <kbd className="ml-1 rounded bg-slate-divider px-1.5 text-xs">F3</kbd><small className="block text-[13px] font-normal text-slate-secondary">Belanja stok, listrik, gaji, dll.</small></span>
          </button>
        </div>
        {error && <p role="alert" className="mb-4 text-status-error">{error}</p>}
        {summary && (
          <>
            <ProfitHero summary={summary} />
            <div className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-2"><CashCard cash={summary.cash} /><AttentionList items={summary.attention} /></div>
            <div className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-2"><TrendChart trend={summary.trend} /><RecentList rows={summary.recent} /></div>
          </>
        )}
      </div>
    </main>
  );
}
