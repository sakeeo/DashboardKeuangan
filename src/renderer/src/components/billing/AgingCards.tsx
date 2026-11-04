import { AlertTriangle, CalendarClock, FileText, Wallet } from 'lucide-react';
import type { AgingReport } from '@main/services/billing/aging.service';
import { formatIDR } from '@shared/money';
import { FinancialSummaryCard } from '@renderer/components/dashboard/FinancialSummaryCard';

export function AgingCards({ report }: { report: AgingReport | null }) {
  if (!report) return null;
  const b = report.buckets;
  const late = b['0-30'].amount + b['31-60'].amount + b['61-90'].amount + b['>90'].amount;
  const lateCount = b['0-30'].count + b['31-60'].count + b['61-90'].count + b['>90'].count;
  const open = b.BELUM_JATUH_TEMPO.count + lateCount;
  return (
    <section aria-label="Ringkasan umur tagihan" className="grid shrink-0 grid-cols-2 gap-4 lg:grid-cols-4">
      <FinancialSummaryCard label="Total Belum Lunas" value={formatIDR(report.total)} icon={Wallet} emphasis hint={`${open} tagihan`} />
      <FinancialSummaryCard label="Belum Jatuh Tempo" value={formatIDR(b.BELUM_JATUH_TEMPO.amount)} icon={CalendarClock} hint={`${b.BELUM_JATUH_TEMPO.count} tagihan`} />
      <FinancialSummaryCard label="Terlambat" value={formatIDR(late)} tone={late > 0 ? 'negative' : 'neutral'} icon={AlertTriangle} hint={`${lateCount} tagihan`} />
      <FinancialSummaryCard label="Terlambat > 30 Hari" value={formatIDR(b['31-60'].amount + b['61-90'].amount + b['>90'].amount)} tone={b['31-60'].amount + b['61-90'].amount + b['>90'].amount > 0 ? 'negative' : 'neutral'} icon={FileText} hint="Perlu segera ditagih" />
    </section>
  );
}
