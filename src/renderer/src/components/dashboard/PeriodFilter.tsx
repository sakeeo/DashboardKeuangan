import type { DashboardPreset } from '@renderer/lib/dashboard-copy';

const ITEMS: { value: DashboardPreset; label: string }[] = [
  { value: 'hari', label: 'Hari ini' }, { value: 'minggu', label: 'Minggu ini' }, { value: 'bulan', label: 'Bulan ini' }, { value: 'tahun', label: 'Tahun ini' }
];

/** Segmen periode Design System v2 (bagian 7.2). */
export function PeriodFilter({ value, onChange }: { value: DashboardPreset; onChange: (p: DashboardPreset) => void }) {
  return (
    <div role="group" aria-label="Pilih periode" className="inline-flex gap-1">
      {ITEMS.map((i) => (
        <button key={i.value} type="button" aria-pressed={value === i.value} onClick={() => onChange(i.value)}
          className={`h-8 rounded-md px-3 text-[12.5px] font-semibold ${value === i.value ? 'bg-primary text-on-primary' : 'bg-ctl text-ctl-fg hover:brightness-95'}`}>{i.label}</button>
      ))}
    </div>
  );
}
