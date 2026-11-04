import type { DashboardSummary } from '@main/services/dashboard.service';
import { formatIDR } from '@shared/money';

const KIND = { CASH: 'Uang tunai', BANK: 'Rekening bank', EWALLET: 'Dompet digital' } as Record<string, string>;

export function CashCard({ cash }: { cash: DashboardSummary['cash'] }) {
  return (
    <section aria-labelledby="cash-t" className="rounded-lg border border-slate-border bg-surface p-6">
      <h2 id="cash-t" className="text-lg">Uang Anda Sekarang</h2>
      <p className="mb-3 text-sm text-slate-secondary">Gabungan kas dan semua rekening</p>
      <p className="mb-4 font-mono text-[30px] font-semibold">{formatIDR(cash.total)}</p>
      {cash.accounts.map((a) => (
        <div key={a.id} className="flex items-center gap-3 border-t border-slate-divider py-3">
          <div className="flex-1"><b className="block text-[15px] font-semibold">{a.name}</b><small className="text-[13px] text-slate-secondary">{KIND[a.kind] ?? a.kind}</small></div>
          <span className="font-mono text-[15px]">{formatIDR(a.balance)}</span>
        </div>
      ))}
    </section>
  );
}
