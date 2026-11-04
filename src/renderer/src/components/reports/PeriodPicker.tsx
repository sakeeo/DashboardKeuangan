import { useEffect, useState } from 'react';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { call } from '@renderer/lib/api';
import { periodLabel } from '@renderer/lib/report-format';
import { todayLocal } from '@renderer/lib/today';
import { presetRange, type Preset } from '@shared/period';

type Choice = Exclude<Preset, 'hari' | 'minggu'> | 'custom';
const ITEMS: { value: Choice; label: string }[] = [
  { value: 'bulan', label: 'Bulan ini' }, { value: 'bulan-lalu', label: 'Bulan lalu' },
  { value: 'tahun', label: 'Tahun ini' }, { value: 'tahun-lalu', label: 'Tahun lalu' }, { value: 'custom', label: 'Pilih tanggal' }
];

export function PeriodPicker({ onChange }: { onChange: (range: { from: string; to: string }) => void }) {
  const [choice, setChoice] = useState<Choice>('bulan');
  const [start, setStart] = useState(1);
  const [custom, setCustom] = useState({ from: todayLocal().slice(0, 8) + '01', to: todayLocal() });
  const [range, setRange] = useState(() => presetRange('bulan', todayLocal(), 1));

  useEffect(() => { void call('business:getProfile').then((p) => p && setStart(p.fiscalYearStart)); }, []);
  useEffect(() => {
    const r = choice === 'custom' ? custom : presetRange(choice, todayLocal(), start);
    setRange(r); onChange(r);
  }, [choice, custom, start]);  // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mb-5 flex flex-wrap items-center gap-4">
      <ChipGroup ariaLabel="Periode laporan" items={ITEMS} value={choice} onChange={setChoice} />
      {choice === 'custom' && (
        <div className="flex items-center gap-2 text-sm">
          <input aria-label="Dari tanggal" type="date" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} className="min-h-[40px] rounded-md border border-slate-border px-2" />
          <span>sampai</span>
          <input aria-label="Sampai tanggal" type="date" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} className="min-h-[40px] rounded-md border border-slate-border px-2" />
        </div>
      )}
      <span className="text-sm text-slate-secondary">{periodLabel(range.from, range.to)}</span>
    </div>
  );
}
