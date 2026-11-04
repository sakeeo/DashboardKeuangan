import type { DashboardPreset } from '@renderer/lib/dashboard-copy';

const ITEMS: { value: DashboardPreset; label: string }[] = [
  { value: 'hari', label: 'Hari ini' }, { value: 'minggu', label: 'Minggu ini' }, { value: 'bulan', label: 'Bulan ini' }, { value: 'tahun', label: 'Tahun ini' }
];

export function PeriodFilter({ value, onChange }: { value: DashboardPreset; onChange: (p: DashboardPreset) => void }) {
  return (
    <div role="group" aria-label="Pilih periode" className="inline-flex rounded-lg border border-line bg-surface p-1">
      {ITEMS.map((i) => (
        <button key={i.value} type="button" aria-pressed={value === i.value} onClick={() => onChange(i.value)}
          className={`min-h-[36px] rounded-md px-3 text-sm font-semibold ${value === i.value ? 'bg-accent text-on-accent' : 'text-fg-muted hover:text-fg'}`}>{i.label}</button>
      ))}
    </div>
  );
}
