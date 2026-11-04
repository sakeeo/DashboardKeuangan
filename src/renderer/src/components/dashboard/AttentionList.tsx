import { useState } from 'react';
import type { AttentionItem } from '@main/services/billing/aging.service';
import { PayModal, type PayDoc } from '@renderer/components/billing/PayModal';
import { attentionText } from '@renderer/lib/dashboard-copy';
import { formatIDR } from '@shared/money';

export function AttentionList({ items }: { items: AttentionItem[] }) {
  const [pay, setPay] = useState<PayDoc | null>(null);
  return (
    <section aria-labelledby="todo-t" className="rounded-lg border border-slate-border bg-surface p-6">
      <h2 id="todo-t" className="text-lg">Perlu Diurus</h2>
      <p className="mb-4 text-sm text-slate-secondary">Urut dari yang paling mendesak</p>
      {items.length === 0 && (
        <div className="py-6 text-center text-slate-subtle"><b className="block">Semua beres!</b><span className="text-sm">Tidak ada tagihan yang perlu diurus.</span></div>
      )}
      {items.map((i) => {
        const t = attentionText(i);
        const overdue = i.daysOverdue > 0;
        return (
          <div key={`${i.kind}-${i.docId}`} className={`mb-3 flex items-center gap-3.5 rounded-md border p-3.5 ${overdue ? 'border-status-error/40 bg-status-error/10' : 'border-status-warning/40 bg-status-warning/10'}`}>
            <div className="min-w-0 flex-1">
              <b className="block text-[15px]">{t.title}</b>
              <small className="text-[13px] text-slate-subtle"><span className={`font-bold ${overdue ? 'text-[#B91C1C]' : 'text-[#B45309]'}`}>{t.status}</span> · {i.number}</small>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span className="font-mono text-sm">{formatIDR(i.outstanding)}</span>
              <button type="button" onClick={() => setPay({ id: i.docId, type: i.kind === 'INVOICE_OVERDUE' ? 'INVOICE' : 'BILL', number: i.number, partyName: i.partyName, outstanding: i.outstanding })}
                className={`min-h-[36px] rounded-md px-3.5 text-sm font-semibold ${overdue ? 'bg-navy text-white hover:bg-navy-hover' : 'border border-slate-border bg-surface hover:border-navy'}`}>{t.actionLabel}</button>
            </div>
          </div>
        );
      })}
      <PayModal open={!!pay} doc={pay} onClose={() => setPay(null)} />
    </section>
  );
}
