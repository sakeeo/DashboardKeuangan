import { useState } from 'react';
import type { AttentionItem } from '@main/services/billing/aging.service';
import { PayModal, type PayDoc } from '@renderer/components/billing/PayModal';
import { useFitRows } from '@renderer/hooks/useFitRows';
import { attentionText } from '@renderer/lib/dashboard-copy';
import { useNav } from '@renderer/stores/nav';
import { formatIDR } from '@shared/money';

const ROW_H = 76;
const RESERVED = 76 + 28;

export function AttentionList({ items }: { items: AttentionItem[] }) {
  const [pay, setPay] = useState<PayDoc | null>(null);
  const { ref, rows } = useFitRows(ROW_H, RESERVED);
  const shown = items.slice(0, rows);
  const rest = items.length - shown.length;
  return (
    <section ref={ref} aria-labelledby="todo-t" className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-line bg-surface p-4">
      <h2 id="todo-t" className="text-base">Perlu Diurus</h2>
      <p className="mb-2 text-[13px] text-fg-muted">Urut dari yang paling mendesak</p>
      {items.length === 0 && (
        <div className="py-4 text-center text-fg-subtle"><b className="block">Semua beres!</b><span className="text-sm">Tidak ada tagihan yang perlu diurus.</span></div>
      )}
      <div className="min-h-0 flex-1 overflow-hidden">
        {shown.map((i) => {
          const t = attentionText(i);
          const overdue = i.daysOverdue > 0;
          return (
            <div key={`${i.kind}-${i.docId}`} className={`mb-2 flex items-center gap-3 rounded-md border p-3 ${overdue ? 'border-status-error/40 bg-status-error/10' : 'border-status-warning/40 bg-status-warning/10'}`} style={{ height: ROW_H - 8 }}>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[15px]">{t.title}</b>
                <small className="text-[13px] text-fg-subtle"><span className={`font-bold ${overdue ? 'text-status-error-fg' : 'text-status-warning-fg'}`}>{t.status}</span> · {i.number}</small>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="font-mono text-sm">{formatIDR(i.outstanding)}</span>
                <button type="button" onClick={() => setPay({ id: i.docId, type: i.kind === 'INVOICE_OVERDUE' ? 'INVOICE' : 'BILL', number: i.number, partyName: i.partyName, outstanding: i.outstanding })}
                  className={`min-h-[30px] rounded-md px-3 text-sm font-semibold ${overdue ? 'bg-primary text-on-primary hover:bg-primary-hover' : 'border border-line bg-surface hover:border-fg'}`}>{t.actionLabel}</button>
              </div>
            </div>
          );
        })}
      </div>
      {rest > 0 && <button type="button" onClick={() => useNav.getState().setPage('bills')} className="mt-1 w-fit text-sm font-semibold underline">+{rest} lainnya</button>}
      <PayModal open={!!pay} doc={pay} onClose={() => setPay(null)} />
    </section>
  );
}
