import { greeting, PRESET_LABEL, type DashboardPreset } from '@renderer/lib/dashboard-copy';
import { openQuickEntry } from '@renderer/lib/quick-entry';
import { periodLabel } from '@renderer/lib/report-format';
import { PeriodFilter } from './PeriodFilter';

interface Props { name: string; preset: DashboardPreset; range: { from: string; to: string } | null; onPreset: (p: DashboardPreset) => void }

export function DashboardHeader({ name, preset, range, onPreset }: Props) {
  const label = PRESET_LABEL[preset].label;
  const big = 'flex min-h-[40px] items-center gap-2 rounded-md px-4 text-sm font-semibold';
  return (
    <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-xl tracking-tight lg:text-2xl">{greeting(new Date().getHours(), name || 'Pemilik usaha')}</h1>
        <p className="text-sm text-fg-muted">Periode aktif: {label.charAt(0).toUpperCase() + label.slice(1)}{range ? ` · ${periodLabel(range.from, range.to)}` : ''}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PeriodFilter value={preset} onChange={onPreset} />
        <button type="button" onClick={() => openQuickEntry('in')} title="Penjualan, pembayaran dari pelanggan" className={`${big} bg-accent text-on-accent hover:bg-accent-hover`}>
          <span aria-hidden="true">↑</span><span>Catat Uang Masuk</span><kbd className="rounded-md bg-on-accent/20 px-1.5 text-xs">F2</kbd>
        </button>
        <button type="button" onClick={() => openQuickEntry('out')} title="Belanja stok, listrik, gaji, dll." className={`${big} border border-line bg-surface hover:border-fg`}>
          <span aria-hidden="true">↓</span><span>Catat Uang Keluar</span><kbd className="rounded-md bg-divider px-1.5 text-xs">F3</kbd>
        </button>
      </div>
    </div>
  );
}
