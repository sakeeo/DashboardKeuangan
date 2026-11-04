import { useState } from 'react';
import type { AttentionItem } from '@main/services/billing/aging.service';
import type { BudgetRow } from '@main/services/budget.service';
import { Thumb, type ThumbTone } from '@renderer/components/brand/Thumb';
import { PayModal, type PayDoc } from '@renderer/components/billing/PayModal';
import { attentionText } from '@renderer/lib/dashboard-copy';
import { useNav } from '@renderer/stores/nav';
import { formatIDR } from '@shared/money';
import { StatusDot } from './StatusDot';

const MAX = 3;

interface CardProps { late: boolean; thumb: ThumbTone; meta: string; title: string; status: string; amount?: string; action: string; onAction: () => void }

/** Kartu status Design System v2 (bagian 7.3): garis merah = terlambat, kuning = segera. */
function StatusCard({ late, thumb, meta, title, status, amount, action, onAction }: CardProps) {
  return (
    <article className={`flex min-w-0 flex-col gap-2.5 rounded-xl border bg-surface p-3 shadow-card ${late ? 'border-status-error/60' : 'border-status-warning'}`}>
      <div className="flex items-start gap-2.5">
        <Thumb tone={thumb} size="sm" />
        <div className="min-w-0 flex-1"><small className="block truncate text-[11.5px] text-fg-muted">{meta}</small><b className="block font-headline text-sm leading-tight">{title}</b></div>
        <StatusDot tone={late ? 'late' : 'soon'} title={late ? 'Terlambat' : 'Segera jatuh tempo'} />
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2">
        <div className="min-w-0">
          <small className={`block text-[11.5px] font-bold ${late ? 'text-status-error-fg' : 'text-status-warning-fg'}`}>{status}</small>
          {amount && <span className="block text-[13px] font-bold tabular-nums">{amount}</span>}
        </div>
        <button type="button" onClick={onAction} className="h-[30px] shrink-0 rounded-md bg-primary px-2.5 text-[11.5px] font-bold text-on-primary hover:bg-primary-hover">{action}</button>
      </div>
    </article>
  );
}

export function AttentionPanel({ items, budgetAlerts = [] }: { items: AttentionItem[]; budgetAlerts?: BudgetRow[] }) {
  const [pay, setPay] = useState<PayDoc | null>(null);
  const total = items.length + budgetAlerts.length;
  const shownItems = items.slice(0, MAX);
  const shownBudget = budgetAlerts.slice(0, Math.max(0, MAX - shownItems.length));
  const rest = total - shownItems.length - shownBudget.length;
  return (
    <section aria-labelledby="todo-t">
      <h2 id="todo-t" className="mb-2.5 ml-1 mt-[18px] flex items-baseline justify-between gap-2 text-lg">
        Perlu Diurus
        {rest > 0 && <button type="button" onClick={() => useNav.getState().setPage('bills')} className="font-body text-[12.5px] font-semibold text-accent-fg underline">+{rest} lainnya</button>}
      </h2>
      {total === 0 ? (
        <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg-subtle shadow-card"><b className="text-fg">Semua beres!</b> Tidak ada yang perlu ditindaklanjuti.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {shownItems.map((i) => {
            const t = attentionText(i); const late = i.daysOverdue > 0;
            return (
              <StatusCard key={`${i.kind}-${i.docId}`} late={late} thumb={late ? 'orange' : 'amber'} meta={i.number} title={t.title} status={t.status} amount={formatIDR(i.outstanding)} action={t.actionLabel}
                onAction={() => setPay({ id: i.docId, type: i.kind === 'INVOICE_OVERDUE' ? 'INVOICE' : 'BILL', number: i.number, partyName: i.partyName, outstanding: i.outstanding })} />
            );
          })}
          {shownBudget.map((b) => (
            <StatusCard key={b.accountId} late={false} thumb="amber" meta="Anggaran" title={`Anggaran ${b.name}`} status={`Terpakai ${b.percent}% dari batas`} action="Lihat" onAction={() => useNav.getState().setPage('assets')} />
          ))}
        </div>
      )}
      <PayModal open={!!pay} doc={pay} onClose={() => setPay(null)} />
    </section>
  );
}
