import { useState } from 'react';
import type { AttentionItem } from '@main/services/billing/aging.service';
import type { BudgetRow } from '@main/services/budget.service';
import { PayModal, type PayDoc } from '@renderer/components/billing/PayModal';
import { attentionText } from '@renderer/lib/dashboard-copy';
import { useNav } from '@renderer/stores/nav';
import { formatIDR } from '@shared/money';

const MAX = 3;

export function AttentionPanel({ items, budgetAlerts = [] }: { items: AttentionItem[]; budgetAlerts?: BudgetRow[] }) {
  const [pay, setPay] = useState<PayDoc | null>(null);
  const total = items.length + budgetAlerts.length;
  const shownItems = items.slice(0, MAX);
  const shownBudget = budgetAlerts.slice(0, Math.max(0, MAX - shownItems.length));
  const rest = total - shownItems.length - shownBudget.length;
  const row = 'flex h-[52px] items-center gap-3 rounded-lg border px-3.5';
  return (
    <section aria-labelledby="todo-t" className="rounded-xl border border-line bg-surface p-5">
      <h2 id="todo-t" className="text-base">Perlu Diurus</h2>
      {total === 0 ? (
        <p className="mt-2 rounded-lg bg-accent/10 px-3 py-3 text-sm text-fg-subtle"><b className="text-fg">Semua beres!</b> Tidak ada yang perlu ditindaklanjuti.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {shownItems.map((i) => {
            const t = attentionText(i); const overdue = i.daysOverdue > 0;
            return (
              <div key={`${i.kind}-${i.docId}`} className={`${row} ${overdue ? 'border-status-error/40 bg-status-error/10' : 'border-status-warning/40 bg-status-warning/10'}`}>
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-sm">{t.title}</b>
                  <small className="text-xs text-fg-subtle"><span className={`font-semibold ${overdue ? 'text-status-error-fg' : 'text-status-warning-fg'}`}>{t.status}</span> · {i.number}</small>
                </div>
                <span className="hidden text-sm tabular-nums sm:block">{formatIDR(i.outstanding)}</span>
                <button type="button" onClick={() => setPay({ id: i.docId, type: i.kind === 'INVOICE_OVERDUE' ? 'INVOICE' : 'BILL', number: i.number, partyName: i.partyName, outstanding: i.outstanding })}
                  className="min-h-[32px] shrink-0 rounded-md border border-line bg-surface px-3 text-sm font-semibold hover:border-fg">{t.actionLabel}</button>
              </div>
            );
          })}
          {shownBudget.map((b) => (
            <div key={b.accountId} className={`${row} border-status-warning/40 bg-status-warning/10`}>
              <div className="min-w-0 flex-1"><b className="block truncate text-sm">Anggaran {b.name}</b><small className="text-xs text-status-warning-fg">Terpakai {b.percent}% dari batas</small></div>
              <button type="button" onClick={() => useNav.getState().setPage('assets')} className="min-h-[32px] shrink-0 rounded-md border border-line bg-surface px-3 text-sm font-semibold hover:border-fg">Lihat</button>
            </div>
          ))}
          {rest > 0 && <button type="button" onClick={() => useNav.getState().setPage('bills')} className="text-sm font-semibold underline">+{rest} lainnya</button>}
        </div>
      )}
      <PayModal open={!!pay} doc={pay} onClose={() => setPay(null)} />
    </section>
  );
}
