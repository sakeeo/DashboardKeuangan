import { useCallback, useEffect, useState } from 'react';
import type { TransactionListRow } from '@main/services/transaction.service';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { StatusBadge } from '@renderer/components/shared/StatusBadge';
import { useToast } from '@renderer/components/shared/Toast';
import { TransferModal } from '@renderer/components/transactions/TransferModal';
import { call } from '@renderer/lib/api';
import { openQuickEntry } from '@renderer/lib/quick-entry';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

type TypeFilter = 'ALL' | 'INCOME' | 'EXPENSE' | 'TRANSFER';
const FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua' }, { value: 'INCOME', label: 'Uang Masuk' },
  { value: 'EXPENSE', label: 'Uang Keluar' }, { value: 'TRANSFER', label: 'Pindah Uang' }
];
const RANGES = [{ value: 'month', label: 'Bulan ini' }, { value: 'all', label: 'Semua waktu' }];

function monthBounds(today: string): { from: string; to: string } {
  const [y, m] = today.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const p = (n: number) => String(n).padStart(2, '0');
  return { from: `${y}-${p(m)}-01`, to: `${y}-${p(m)}-${p(last)}` };
}

export function TransactionsPage() {
  const version = useDataVersion((s) => s.version);
  const [type, setType] = useState<TypeFilter>('ALL');
  const [range, setRange] = useState('month');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [rows, setRows] = useState<TransactionListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [transferOpen, setTransferOpen] = useState(false);
  const [toCancel, setToCancel] = useState<TransactionListRow | null>(null);
  const [reason, setReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => { const t = setTimeout(() => setDebouncedQ(q), 250); return () => clearTimeout(t); }, [q]);

  const load = useCallback(() => {
    const b = range === 'month' ? monthBounds(todayLocal()) : {};
    void call('transaction:list', { ...b, type: type === 'ALL' ? undefined : type, q: debouncedQ || undefined, limit: 100 })
      .then((r) => { setRows(r.rows); setTotal(r.total); });
  }, [type, range, debouncedQ]);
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

  const big = 'min-h-[60px] rounded-md px-7 text-[17px] font-semibold';
  return (
    <PageContainer title="Uang Masuk & Keluar">
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <button type="button" onClick={() => openQuickEntry('in')} className={`${big} bg-sage text-white hover:bg-sage-dark`}>Catat Uang Masuk</button>
        <button type="button" onClick={() => openQuickEntry('out')} className={`${big} border border-slate-border bg-surface hover:border-navy`}>Catat Uang Keluar</button>
        <button type="button" onClick={() => setTransferOpen(true)} className={`${big} border border-slate-border bg-surface hover:border-navy`}>Pindah Uang</button>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <ChipGroup ariaLabel="Jenis catatan" items={FILTERS} value={type} onChange={setType} />
        <ChipGroup ariaLabel="Periode" items={RANGES} value={range} onChange={setRange} />
        <input aria-label="Cari catatan" placeholder="Cari catatan…" value={q} onChange={(e) => setQ(e.target.value)}
          className="min-h-[44px] w-64 rounded-md border border-slate-border px-3.5 outline-none focus:border-navy" />
      </div>
      <section className="rounded-lg border border-slate-border bg-surface p-6" aria-label="Daftar catatan">
        {rows.length === 0 && <p className="py-6 text-center text-slate-secondary">Belum ada catatan. Mulai dengan mencatat uang masuk atau uang keluar.</p>}
        {rows.map((r) => {
          const reversed = r.status === 'REVERSED';
          const amountText = r.type === 'INCOME' || r.type === 'CAPITAL' ? formatIDR(r.amount, { showSign: true })
            : r.type === 'EXPENSE' || r.type === 'DRAWING' ? formatIDR(-r.amount) : formatIDR(r.amount);
          const color = reversed ? 'text-slate-secondary' : r.type === 'INCOME' || r.type === 'CAPITAL' ? 'text-sage-dark' : r.type === 'EXPENSE' || r.type === 'DRAWING' ? 'text-status-error' : 'text-navy';
          return (
            <div key={r.id} className="flex items-center gap-4 border-t border-slate-divider py-3.5 first:border-t-0">
              <div className="min-w-0 flex-1">
                <b className={`block truncate text-[15px] ${reversed ? 'line-through' : ''}`}>{r.description ?? r.number}</b>
                <small className="text-[13px] text-slate-secondary">{r.date} · {r.accountLabel}</small>
              </div>
              {reversed && <StatusBadge tone="warning">Dibatalkan</StatusBadge>}
              <span className={`whitespace-nowrap font-mono text-[15px] font-medium ${color} ${reversed ? 'line-through' : ''}`}>{amountText}</span>
              {!reversed && r.type !== 'OPENING_BALANCE' && (
                <button type="button" onClick={() => { setToCancel(r); setReason(''); setCancelError(null); }}
                  className="min-h-[36px] text-sm font-semibold text-slate-subtle underline hover:text-navy">Batalkan catatan</button>
              )}
            </div>
          );
        })}
        {total > rows.length && <p className="pt-4 text-center text-sm text-slate-secondary">Menampilkan {rows.length} dari {total} catatan. Persempit pencarian untuk melihat lainnya.</p>}
      </section>
      <TransferModal open={transferOpen} onClose={() => setTransferOpen(false)} />
      <ConfirmDialog open={!!toCancel} title="Batalkan catatan ini?" confirmLabel="Ya, batalkan" onConfirm={confirmCancel}
        onCancel={() => setToCancel(null)} message="Catatan tidak dihapus. Pembukuan dikoreksi otomatis dan riwayatnya tetap tersimpan.">
        <label htmlFor="cancel-reason" className="mb-2 block text-[15px] font-semibold">Alasan pembatalan</label>
        <input id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-[44px] w-full rounded-md border border-slate-border px-3" />
        {cancelError && <p role="alert" className="mt-2 text-sm text-status-error">{cancelError}</p>}
      </ConfirmDialog>
    </PageContainer>
  );
}
