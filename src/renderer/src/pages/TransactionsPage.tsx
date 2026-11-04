import { useCallback, useEffect, useState } from 'react';
import type { TransactionListRow } from '@main/services/transaction.service';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { StatusBadge } from '@renderer/components/shared/StatusBadge';
import { useToast } from '@renderer/components/shared/Toast';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { TransferModal } from '@renderer/components/transactions/TransferModal';
import { call } from '@renderer/lib/api';
import { openQuickEntry } from '@renderer/lib/quick-entry';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { useReadOnly } from '@renderer/stores/license';
import { formatIDR } from '@shared/money';

type TypeFilter = 'ALL' | 'INCOME' | 'EXPENSE' | 'TRANSFER';
type SortKey = 'date' | 'amount' | 'description' | 'number';
type Query = { page: number; pageSize: number; sort?: { key: string; dir: 'asc' | 'desc' }; search: string };
const FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua' }, { value: 'INCOME', label: 'Uang Masuk' },
  { value: 'EXPENSE', label: 'Uang Keluar' }, { value: 'TRANSFER', label: 'Pindah Uang' }
];
const RANGES = [{ value: 'month', label: 'Bulan ini' }, { value: 'all', label: 'Semua waktu' }];
const TYPE_LABEL: Record<string, string> = {
  INCOME: 'Uang masuk', EXPENSE: 'Uang keluar', TRANSFER: 'Pindah uang', CAPITAL: 'Tambah modal', DRAWING: 'Ambil uang pribadi', OPENING_BALANCE: 'Saldo awal'
};

function monthBounds(today: string): { from: string; to: string } {
  const [y, m] = today.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const p = (n: number) => String(n).padStart(2, '0');
  return { from: `${y}-${p(m)}-01`, to: `${y}-${p(m)}-${p(last)}` };
}

export function TransactionsPage() {
  const version = useDataVersion((s) => s.version);
  const readOnly = useReadOnly();
  const [type, setType] = useState<TypeFilter>('ALL');
  const [range, setRange] = useState('month');
  const [query, setQuery] = useState<Query | null>(null);
  const [rows, setRows] = useState<TransactionListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [transferOpen, setTransferOpen] = useState(false);
  const [toCancel, setToCancel] = useState<TransactionListRow | null>(null);
  const [reason, setReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!query) return;
    const b = range === 'month' ? monthBounds(todayLocal()) : {};
    void call('transaction:list', {
      ...b, type: type === 'ALL' ? undefined : type, q: query.search || undefined,
      limit: query.pageSize, offset: query.page * query.pageSize,
      sort: query.sort ? { key: query.sort.key as SortKey, dir: query.sort.dir } : undefined
    }).then((r) => { setRows(r.rows); setTotal(r.total); });
  }, [type, range, query]);
  useEffect(() => { load(); }, [load, version]);

  async function confirmCancel() {
    if (!toCancel) return;
    if (!reason.trim()) { setCancelError('Tulis alasan pembatalan.'); return; }
    try {
      await call('transaction:reverse', { id: toCancel.id, reason: reason.trim() });
      setToCancel(null); setReason(''); setCancelError(null);
      useDataVersion.getState().bump();
      useToast.getState().show('Catatan dibatalkan');
    } catch (e) { setCancelError((e as Error).message); }
  }

  const columns: Column<TransactionListRow>[] = [
    { key: 'date', header: 'Tanggal', sortable: true, width: '120px', cell: (r) => r.date },
    { key: 'description', header: 'Keterangan', sortable: true, cell: (r) => (
      <span className={r.status === 'REVERSED' ? 'line-through' : ''}>{r.description ?? r.number}{r.status === 'REVERSED' && <> <StatusBadge tone="warning">Dibatalkan</StatusBadge></>}</span>) },
    { key: 'account', header: 'Rekening', width: '180px', cell: (r) => r.accountLabel },
    { key: 'type', header: 'Jenis', width: '150px', cell: (r) => TYPE_LABEL[r.type] ?? r.type },
    { key: 'amount', header: 'Jumlah', sortable: true, align: 'right', width: '160px', cell: (r) => {
      const inc = r.type === 'INCOME' || r.type === 'CAPITAL'; const out = r.type === 'EXPENSE' || r.type === 'DRAWING';
      const text = inc ? formatIDR(r.amount, { showSign: true }) : out ? formatIDR(-r.amount) : formatIDR(r.amount);
      const color = r.status === 'REVERSED' ? 'text-fg-muted line-through' : inc ? 'text-status-success-fg' : out ? 'text-status-error-fg' : 'text-fg';
      return <span className={color}>{text}</span>;
    } },
    { key: 'action', header: 'Aksi', width: '150px', cell: (r) => (r.status !== 'REVERSED' && r.type !== 'OPENING_BALANCE'
      ? <button type="button" onClick={() => { setToCancel(r); setReason(''); setCancelError(null); }} className="text-sm font-semibold text-fg-subtle underline hover:text-fg">Batalkan catatan</button> : null) }
  ];

  const big = 'flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-[11.5px] font-bold uppercase tracking-[0.04em]';
  const actions = (
    <div className="flex gap-2">
      <button type="button" disabled={readOnly} onClick={() => openQuickEntry('in')} className={`${big} bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60`}>Catat Uang Masuk</button>
      <button type="button" disabled={readOnly} onClick={() => openQuickEntry('out')} className={`${big} bg-ctl text-ctl-fg hover:brightness-95 disabled:opacity-60`}>Catat Uang Keluar</button>
      <button type="button" disabled={readOnly} onClick={() => setTransferOpen(true)} className={`${big} bg-ctl text-ctl-fg hover:brightness-95 disabled:opacity-60`}>Pindah Uang</button>
    </div>
  );
  const toolbar = (
    <div className="flex items-center gap-3">
      <ChipGroup ariaLabel="Jenis catatan" items={FILTERS} value={type} onChange={(v) => { setType(v); setQuery((q) => q && { ...q, page: 0 }); }} />
      <ChipGroup ariaLabel="Periode" items={RANGES} value={range} onChange={(v) => { setRange(v); setQuery((q) => q && { ...q, page: 0 }); }} />
    </div>
  );

  return (
    <PageContainer title="Uang Masuk & Keluar" subtitle="Semua catatan uang masuk, keluar, dan pindah uang" actions={actions} fit>
      <DataTable caption="Daftar catatan" mode="server" columns={columns} rows={rows} rowKey={(r) => r.id} pageSize="fit"
        emptyText="Belum ada catatan. Mulai dengan mencatat uang masuk atau uang keluar." toolbar={toolbar}
        emptyAction={<button type="button" disabled={readOnly} onClick={() => openQuickEntry('in')} className="min-h-[40px] rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Catat uang masuk pertama</button>}
        server={{ total, page: query?.page ?? 0, sort: query?.sort, search: query?.search ?? '', onChange: setQuery }} />
      <TransferModal open={transferOpen} onClose={() => setTransferOpen(false)} />
      <ConfirmDialog open={!!toCancel} title="Batalkan catatan ini?" confirmLabel="Ya, batalkan" onConfirm={confirmCancel}
        onCancel={() => setToCancel(null)} message="Catatan tidak dihapus. Pembukuan dikoreksi otomatis dan riwayatnya tetap tersimpan.">
        <label htmlFor="cancel-reason" className="mb-2 block text-[15px] font-semibold">Alasan pembatalan</label>
        <input id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-[44px] w-full rounded-md border border-line px-3" />
        {cancelError && <p role="alert" className="mt-2 text-sm text-status-error-fg">{cancelError}</p>}
      </ConfirmDialog>
    </PageContainer>
  );
}
