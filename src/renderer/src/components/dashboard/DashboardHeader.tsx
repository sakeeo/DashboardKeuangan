import { ArrowDown, ArrowUp } from 'lucide-react';
import { greeting, PRESET_LABEL, type DashboardPreset } from '@renderer/lib/dashboard-copy';
import { openQuickEntry } from '@renderer/lib/quick-entry';
import { periodLabel } from '@renderer/lib/report-format';
import { useReadOnly } from '@renderer/stores/license';
import { PeriodFilter } from './PeriodFilter';

interface Props { name: string; preset: DashboardPreset; range: { from: string; to: string } | null; onPreset: (p: DashboardPreset) => void }

const ACTION = 'flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-[11.5px] font-bold uppercase tracking-[0.04em]';

export function DashboardHeader({ name, preset, range, onPreset }: Props) {
  const label = PRESET_LABEL[preset].label;
  const readOnly = useReadOnly();
  return (
    <div className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="truncate text-[26px] leading-tight tracking-tight">{greeting(new Date().getHours(), name || 'Pemilik usaha')}</h1>
        <p className="text-[13px] text-fg-muted">Periode aktif: {label.charAt(0).toUpperCase() + label.slice(1)}{range ? ` · ${periodLabel(range.from, range.to)}` : ''}</p>
      </div>
      <div className="flex flex-col items-end gap-2">
        <PeriodFilter value={preset} onChange={onPreset} />
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={readOnly} onClick={() => openQuickEntry('in')} title="Penjualan, pembayaran dari pelanggan" className={`${ACTION} bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60`}>
            <ArrowUp size={16} aria-hidden="true" /><span>Catat Uang Masuk</span><kbd className="rounded-sm bg-on-primary/20 px-1 text-[10px]">F2</kbd>
          </button>
          <button type="button" disabled={readOnly} onClick={() => openQuickEntry('out')} title="Belanja stok, listrik, gaji, dll." className={`${ACTION} bg-ctl text-ctl-fg hover:brightness-95 disabled:opacity-60`}>
            <ArrowDown size={16} aria-hidden="true" /><span>Catat Uang Keluar</span><kbd className="rounded-sm bg-ctl-fg/15 px-1 text-[10px]">F3</kbd>
          </button>
        </div>
      </div>
    </div>
  );
}
