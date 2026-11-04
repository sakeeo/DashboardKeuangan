import { useEffect, useState } from 'react';
import type { FiscalClosingRow } from '@main/services/accounting/fiscal-closing.service';
import type { PeriodRow } from '@main/services/accounting/period.service';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { useToast } from '@renderer/components/shared/Toast';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { call } from '@renderer/lib/api';
import { formatAmountCell } from '@renderer/lib/report-format';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { useIsBasic, useLicense, useReadOnly } from '@renderer/stores/license';

export function ClosingTab() {
  const version = useDataVersion((s) => s.version);
  const basic = useIsBasic();
  const readOnly = useReadOnly();
  const [year, setYear] = useState(Number(todayLocal().slice(0, 4)));
  const [periods, setPeriods] = useState<PeriodRow[]>([]);
  const [closings, setClosings] = useState<FiscalClosingRow[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void call('period:list', { year }).then(setPeriods);
    void call('fiscal:list').then(setClosings);
  }, [year, version]);

  async function toggle(p: PeriodRow) {
    if (basic) { useLicense.getState().openUpgrade(); return; }
    try { await call(p.status === 'OPEN' ? 'period:lock' : 'period:unlock', { periodKey: p.periodKey }); setError(null); useDataVersion.getState().bump(); }
    catch (e) { setError((e as Error).message); }
  }
  async function close() {
    try { const r = await call('fiscal:close', { year }); setConfirm(false); setError(null); useDataVersion.getState().bump();
      useToast.getState().show(`Tahun ${year} ditutup. Laba ditahan ${formatAmountCell(r.retainedEarningsAmount)}`); }
    catch (e) { setConfirm(false); setError((e as Error).message); }
  }

  const columns: Column<PeriodRow>[] = [
    { key: 'period', header: 'Periode', sortable: true, sortValue: (p) => p.periodKey, cell: (p) => p.periodKey },
    { key: 'status', header: 'Status', sortable: true, width: '160px', sortValue: (p) => p.status, cell: (p) => (p.status === 'LOCKED' ? 'Terkunci' : 'Terbuka') },
    { key: 'action', header: 'Aksi', width: '160px', cell: (p) => <button type="button" className="underline disabled:opacity-60" disabled={readOnly} onClick={() => toggle(p)}>{p.status === 'OPEN' ? 'Kunci' : 'Buka kunci'}{basic ? ' · Advance' : ''}</button> }
  ];

  return (
    <div className="flex h-full min-h-0 gap-6">
      <div className="min-w-0 flex-1">
        <DataTable caption="Periode pembukuan" columns={columns} rows={periods} rowKey={(p) => p.id} pageSize="fit"
          defaultSort={{ key: 'period', dir: 'asc' }} emptyText="Belum ada periode untuk tahun ini." />
      </div>
      <aside className="w-[320px] shrink-0 space-y-3 overflow-y-auto rounded-xl border border-line bg-surface shadow-card p-4">
        <div className="flex items-center gap-3">
          <label htmlFor="cl-year" className="font-semibold">Tahun</label>
          <input id="cl-year" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="min-h-[40px] w-28 rounded-md border border-line bg-surface px-2" />
        </div>
        <button type="button" disabled={readOnly} onClick={() => setConfirm(true)} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary disabled:opacity-60">Tutup buku {year}</button>
        {error && <p role="alert" className="text-status-error-fg">{error}</p>}
        {closings.length > 0 && <p className="text-sm">Tahun yang sudah ditutup: {closings.map((c) => c.fiscalYear).join(', ')}</p>}
      </aside>
      <ConfirmDialog open={confirm} title={`Tutup buku ${year}?`} confirmLabel="Ya, tutup buku" onConfirm={close} onCancel={() => setConfirm(false)}
        message="Saldo pendapatan dan beban dipindahkan ke Laba Ditahan, lalu seluruh periode tahun ini dikunci permanen." />
    </div>
  );
}
