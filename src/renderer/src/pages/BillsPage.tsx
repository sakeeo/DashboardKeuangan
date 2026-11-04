import { useEffect, useState } from 'react';
import type { AgingReport } from '@main/services/billing/aging.service';
import type { DocRow } from '@main/services/billing/documents';
import { AgingCards } from '@renderer/components/billing/AgingCards';
import { NewDocumentModal } from '@renderer/components/billing/NewDocumentModal';
import { PayModal, type PayDoc } from '@renderer/components/billing/PayModal';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { StatusBadge } from '@renderer/components/shared/StatusBadge';
import { call } from '@renderer/lib/api';
import { describeDue, statusLabel, statusTone } from '@renderer/lib/billing';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

type Tab = 'invoice' | 'bill';

export function BillsPage() {
  const version = useDataVersion((s) => s.version);
  const [tab, setTab] = useState<Tab>('invoice');
  const [onlyOpen, setOnlyOpen] = useState('open');
  const [rows, setRows] = useState<DocRow[]>([]);
  const [aging, setAging] = useState<AgingReport | null>(null);
  const [payDoc, setPayDoc] = useState<PayDoc | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const isInvoice = tab === 'invoice';

  useEffect(() => {
    const type = isInvoice ? 'INVOICE' : 'BILL';
    void (isInvoice ? call('invoice:list') : call('bill:list')).then(setRows);
    void call('aging:get', { type }).then(setAging);
  }, [isInvoice, version]);

  const today = todayLocal();
  const shown = rows.filter((r) => onlyOpen === 'all' || (r.status !== 'PAID' && r.status !== 'VOID'));

  return (
    <PageContainer title="Tagihan">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <ChipGroup ariaLabel="Jenis tagihan" items={[{ value: 'invoice', label: 'Tagihan ke pelanggan' }, { value: 'bill', label: 'Tagihan dari pemasok' }]} value={tab} onChange={setTab} />
        <button type="button" onClick={() => setNewOpen(true)} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white hover:bg-navy-hover">Tambah tagihan</button>
      </div>
      <AgingCards report={aging} />
      <div className="mb-3"><ChipGroup ariaLabel="Tampilan" items={[{ value: 'open', label: 'Belum lunas' }, { value: 'all', label: 'Semua' }]} value={onlyOpen} onChange={setOnlyOpen} /></div>
      <section className="rounded-lg border border-slate-border bg-surface p-6" aria-label="Daftar tagihan">
        {shown.length === 0 && <p className="py-6 text-center text-slate-secondary">Tidak ada tagihan yang perlu diurus.</p>}
        {shown.map((r) => {
          const open = r.status !== 'PAID' && r.status !== 'VOID';
          return (
            <div key={r.id} className="flex items-center gap-4 border-t border-slate-divider py-3.5 first:border-t-0">
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[15px]">{r.partyName}</b>
                <small className="text-[13px] text-slate-secondary">{r.number} · {open ? describeDue(r.dueDate, today) : `Jatuh tempo ${r.dueDate}`}</small>
              </div>
              <StatusBadge tone={statusTone(r.status)}>{statusLabel(r.status)}</StatusBadge>
              <span className="whitespace-nowrap font-mono text-[15px] font-medium">{formatIDR(open ? r.outstanding : r.total)}</span>
              {open && (
                <button type="button" onClick={() => setPayDoc({ id: r.id, type: isInvoice ? 'INVOICE' : 'BILL', number: r.number, partyName: r.partyName, outstanding: r.outstanding })}
                  className="min-h-[40px] rounded-md bg-sage px-4 text-sm font-semibold text-white hover:bg-sage-dark">{isInvoice ? 'Tandai Lunas' : 'Bayar Sekarang'}</button>
              )}
            </div>
          );
        })}
      </section>
      <PayModal open={!!payDoc} doc={payDoc} onClose={() => setPayDoc(null)} />
      <NewDocumentModal open={newOpen} type={isInvoice ? 'INVOICE' : 'BILL'} onClose={() => setNewOpen(false)} />
    </PageContainer>
  );
}
