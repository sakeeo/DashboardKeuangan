import { useEffect, useState } from 'react';
import type { DashboardSummary } from '@main/services/dashboard.service';
import { AttentionList } from '@renderer/components/dashboard/AttentionList';
import { KpiStrip } from '@renderer/components/dashboard/KpiStrip';
import { PeriodSegment } from '@renderer/components/dashboard/PeriodSegment';
import { RecentList } from '@renderer/components/dashboard/RecentList';
import { TrendChart } from '@renderer/components/dashboard/TrendChart';
import { PageContainer } from '@renderer/components/layout/PageContainer';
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

  const big = 'flex min-h-[44px] items-center gap-2 rounded-md px-4 text-[15px] font-semibold';
  const actions = (
    <div className="flex items-center gap-3">
      <PeriodSegment value={preset} onChange={setPreset} />
      <button type="button" onClick={() => openQuickEntry('in')} title="Penjualan, pembayaran dari pelanggan" className={`${big} bg-accent text-on-accent hover:bg-accent-hover`}>
        <span aria-hidden="true">↑</span><span>Catat Uang Masuk</span><kbd className="rounded bg-on-accent/20 px-1.5 text-xs">F2</kbd>
      </button>
      <button type="button" onClick={() => openQuickEntry('out')} title="Belanja stok, listrik, gaji, dll." className={`${big} border border-line bg-surface hover:border-fg`}>
        <span aria-hidden="true">↓</span><span>Catat Uang Keluar</span><kbd className="rounded bg-divider px-1.5 text-xs">F3</kbd>
      </button>
    </div>
  );
  return (
    <PageContainer title={greeting(new Date().getHours(), name || 'Pemilik usaha')} actions={actions} fit>
      {error && <p role="alert" className="mb-2 text-status-error-fg">{error}</p>}
      {summary && (
        <div className="flex h-full min-h-0 flex-col gap-3">
          <KpiStrip summary={summary} />
          <div className="grid min-h-0 flex-1 grid-cols-12 gap-3">
            <div className="col-span-5 min-h-0"><TrendChart trend={summary.trend} /></div>
            <div className="col-span-4 min-h-0"><AttentionList items={summary.attention} /></div>
            <div className="col-span-3 min-h-0"><RecentList rows={summary.recent} /></div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
