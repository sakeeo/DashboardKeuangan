import type { AgingReport } from '@main/services/billing/aging.service';
import { formatIDR } from '@shared/money';

const LABELS: Record<keyof AgingReport['buckets'], string> = {
  BELUM_JATUH_TEMPO: 'Belum jatuh tempo', '0-30': 'Terlambat 1–30 hari', '31-60': 'Terlambat 31–60 hari',
  '61-90': 'Terlambat 61–90 hari', '>90': 'Terlambat lebih dari 90 hari'
};

export function AgingCards({ report }: { report: AgingReport | null }) {
  if (!report) return null;
  return (
    <section aria-label="Ringkasan umur tagihan" className="grid shrink-0 grid-cols-5 gap-3">
      {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => (
        <div key={k} className="rounded-md border border-line bg-surface px-3 py-2">
          <div className="text-[13px] text-fg-muted">{LABELS[k]}</div>
          <div className="font-mono text-[15px] font-medium">{formatIDR(report.buckets[k].amount)}</div>
          <div className="text-[13px] text-fg-muted">{report.buckets[k].count} tagihan</div>
        </div>
      ))}
    </section>
  );
}
