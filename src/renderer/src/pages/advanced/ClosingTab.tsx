import { useEffect, useState } from 'react';
import type { FiscalClosingRow } from '@main/services/accounting/fiscal-closing.service';
import type { PeriodRow } from '@main/services/accounting/period.service';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { formatAmountCell } from '@renderer/lib/report-format';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';

export function ClosingTab() {
  const version = useDataVersion((s) => s.version);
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
    try { await call(p.status === 'OPEN' ? 'period:lock' : 'period:unlock', { periodKey: p.periodKey }); setError(null); useDataVersion.getState().bump(); }
    catch (e) { setError((e as Error).message); }
  }
  async function close() {
    try { const r = await call('fiscal:close', { year }); setConfirm(false); setError(null); useDataVersion.getState().bump();
      useToast.getState().show(`Tahun ${year} ditutup. Laba ditahan ${formatAmountCell(r.retainedEarningsAmount)}`); }
    catch (e) { setConfirm(false); setError((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <label htmlFor="cl-year" className="font-semibold">Tahun</label>
        <input id="cl-year" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="min-h-[40px] w-28 rounded-md border border-slate-border px-2" />
        <button type="button" onClick={() => setConfirm(true)} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white">Tutup buku {year}</button>
      </div>
      {error && <p role="alert" className="text-status-error">{error}</p>}
      <table className="w-full max-w-xl rounded-lg border border-slate-border bg-surface text-sm">
        <thead><tr className="bg-background text-left"><th className="p-2">Periode</th><th>Status</th><th /></tr></thead>
        <tbody>{periods.map((p) => (
          <tr key={p.id} className="border-t border-slate-divider"><td className="p-2 font-mono">{p.periodKey}</td><td>{p.status === 'LOCKED' ? 'Terkunci' : 'Terbuka'}</td>
            <td><button type="button" className="underline" onClick={() => toggle(p)}>{p.status === 'OPEN' ? 'Kunci' : 'Buka kunci'}</button></td></tr>))}</tbody>
      </table>
      {closings.length > 0 && <p className="text-sm">Tahun yang sudah ditutup: {closings.map((c) => c.fiscalYear).join(', ')}</p>}
      <ConfirmDialog open={confirm} title={`Tutup buku ${year}?`} confirmLabel="Ya, tutup buku" onConfirm={close} onCancel={() => setConfirm(false)}
        message="Saldo pendapatan dan beban dipindahkan ke Laba Ditahan, lalu seluruh periode tahun ini dikunci permanen." />
    </div>
  );
}
