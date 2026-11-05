import { useEffect, useState } from 'react';
import type { AgingReport } from '@main/services/billing/aging.service';
import type { DocRow } from '@main/services/billing/documents';
import { AgingCards } from '@renderer/components/billing/AgingCards';
import { NewDocumentModal } from '@renderer/components/billing/NewDocumentModal';
import { PayModal, type PayDoc } from '@renderer/components/billing/PayModal';
import { PrintActions } from '@renderer/components/billing/PrintActions';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { StatusBadge } from '@renderer/components/shared/StatusBadge';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { call } from '@renderer/lib/api';
import { describeDue, statusLabel, statusTone } from '@renderer/lib/billing';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { useReadOnly } from '@renderer/stores/license';
import { formatIDR } from '@shared/money';

type Tab = 'invoice' | 'bill';

export function BillsPage() {
  const version = useDataVersion((s) => s.version);
  const readOnly = useReadOnly();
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
  const isOpen = (r: DocRow) => r.status !== 'PAID' && r.status !== 'VOID';
  const shown = rows.filter((r) => onlyOpen === 'all' || isOpen(r));

  const columns: Column<DocRow>[] = [
    { key: 'party', header: 'Pihak', sortable: true, sortValue: (r) => r.partyName, cell: (r) => r.partyName },
    { key: 'number', header: 'No.', sortable: true, width: '150px', sortValue: (r) => r.number, cell: (r) => r.number },
    { key: 'due', header: 'Jatuh tempo', sortable: true, width: '230px', sortValue: (r) => r.dueDate, cell: (r) => (isOpen(r) ? describeDue(r.dueDate, today) : `Jatuh tempo ${r.dueDate}`) },
    { key: 'status', header: 'Status', width: '140px', cell: (r) => <StatusBadge tone={statusTone(r.status)}>{statusLabel(r.status)}</StatusBadge> },
    { key: 'amount', header: 'Sisa', sortable: true, align: 'right', width: '160px', sortValue: (r) => (isOpen(r) ? r.outstanding : r.total), cell: (r) => formatIDR(isOpen(r) ? r.outstanding : r.total) },
    { key: 'action', header: 'Aksi', width: '230px', cell: (r) => (
      <div className="flex items-center gap-2">
        {isOpen(r) ? <button type="button" onClick={() => setPayDoc({ id: r.id, type: isInvoice ? 'INVOICE' : 'BILL', number: r.number, partyName: r.partyName, outstanding: r.outstanding })}
          className="rounded-md bg-primary px-3 py-1 text-sm font-semibold text-on-primary hover:bg-primary-hover">{isInvoice ? 'Tandai Lunas' : 'Bayar Sekarang'}</button> : null}
        <PrintActions kind={isInvoice ? 'INVOICE' : 'BILL'} id={r.id} number={r.number} />
      </div>) }
  ];

  const actions = <button type="button" disabled={readOnly} onClick={() => setNewOpen(true)} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Tambah tagihan</button>;
  return (
    <PageContainer title="Tagihan" subtitle="Pantau tagihan ke pelanggan dan dari pemasok" actions={actions} fit>
      <div className="flex h-full min-h-0 flex-col gap-3">
        <div className="flex shrink-0 items-center justify-between gap-4">
          <ChipGroup ariaLabel="Jenis tagihan" items={[{ value: 'invoice', label: 'Tagihan ke pelanggan' }, { value: 'bill', label: 'Tagihan dari pemasok' }]} value={tab} onChange={setTab} />
          <ChipGroup ariaLabel="Tampilan" items={[{ value: 'open', label: 'Belum lunas' }, { value: 'all', label: 'Semua' }]} value={onlyOpen} onChange={setOnlyOpen} />
        </div>
        <AgingCards report={aging} />
        <div className="min-h-0 flex-1">
          <DataTable caption="Daftar tagihan" columns={columns} rows={shown} rowKey={(r) => r.id} pageSize="fit" searchText={(r) => `${r.partyName} ${r.number}`}
            defaultSort={{ key: 'due', dir: 'asc' }} emptyText="Tidak ada tagihan yang perlu diurus."
            emptyAction={<button type="button" disabled={readOnly} onClick={() => setNewOpen(true)} className="min-h-[40px] rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Tambah tagihan</button>} />
        </div>
      </div>
      <PayModal open={!!payDoc} doc={payDoc} onClose={() => setPayDoc(null)} />
      <NewDocumentModal open={newOpen} type={isInvoice ? 'INVOICE' : 'BILL'} onClose={() => setNewOpen(false)} />
    </PageContainer>
  );
}
