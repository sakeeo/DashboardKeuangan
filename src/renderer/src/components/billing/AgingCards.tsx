import type { AgingReport } from '@main/services/billing/aging.service';
import { formatIDR } from '@shared/money';

const LABELS: Record<keyof AgingReport['buckets'], string> = {
  BELUM_JATUH_TEMPO: 'Belum jatuh tempo', '0-30': 'Terlambat 1–30 hari', '31-60': 'Terlambat 31–60 hari',
  '61-90': 'Terlambat 61–90 hari', '>90': 'Terlambat lebih dari 90 hari'
};

export function AgingCards({ report }: { report: AgingReport | null }) {
  if (!report) return null;
  return (
    <section aria-label="Ringkasan umur tagihan" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
      {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => (
        <div key={k} className="rounded-md border border-slate-border bg-surface p-4">
          <div className="text-[13px] text-slate-secondary">{LABELS[k]}</div>
          <div className="mt-1 font-mono text-[17px] font-medium">{formatIDR(report.buckets[k].amount)}</div>
          <div className="text-[13px] text-slate-secondary">{report.buckets[k].count} tagihan</div>
        </div>
      ))}
    </section>
  );
}
