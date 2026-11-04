import { useEffect, useState } from 'react';
import type { ExportTable } from '@main/services/export/table';
import { agingToTable, balanceSheetToTable, budgetToTable, cashFlowToTable, profitLossToTable } from '@main/services/export/report-tables';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { PeriodPicker } from '@renderer/components/reports/PeriodPicker';
import { ReportTable } from '@renderer/components/reports/ReportTable';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { toHeader } from '@renderer/lib/report-header';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';
import { AdvancedAccountingPage } from './advanced/AdvancedAccountingPage';

type Tab = 'profit' | 'balance' | 'cash' | 'invoice' | 'bill' | 'budget' | 'advanced';
const TABS: { value: Tab; label: string }[] = [
  { value: 'profit', label: 'Untung Rugi' }, { value: 'balance', label: 'Posisi Keuangan' }, { value: 'cash', label: 'Arus Uang' },
  { value: 'invoice', label: 'Tagihan ke Pelanggan' }, { value: 'bill', label: 'Tagihan dari Pemasok' }, { value: 'budget', label: 'Anggaran' },
  { value: 'advanced', label: 'Akuntansi Lanjutan' }
];

export function ReportsPage() {
  const version = useDataVersion((s) => s.version);
  const [tab, setTab] = useState<Tab>('profit');
  const [range, setRange] = useState({ from: todayLocal().slice(0, 8) + '01', to: todayLocal() });
  const [table, setTable] = useState<ExportTable | null>(null);
  const [balanceNote, setBalanceNote] = useState<{ ok: boolean; diff: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (tab === 'advanced') return;
    let alive = true;
    (async () => {
      try {
        const name = toHeader(await call('business:getProfile'));
        setBalanceNote(null); setError(null);
        let t: ExportTable;
        if (tab === 'profit') t = profitLossToTable(await call('report:profitLoss', range), name);
        else if (tab === 'balance') {
          const bs = await call('report:balanceSheet', { asOf: range.to });
          setBalanceNote({ ok: bs.balanced, diff: bs.totalAssets - bs.totalLiabilities - bs.totalEquity });
          t = balanceSheetToTable(bs, name);
        } else if (tab === 'cash') t = cashFlowToTable(await call('report:cashFlow', range), name);
        else if (tab === 'invoice' || tab === 'bill') {
          const type = tab === 'invoice' ? 'INVOICE' : 'BILL';
          t = agingToTable(await call('aging:get', { type, asOf: range.to }), tab === 'invoice' ? 'Tagihan ke Pelanggan' : 'Tagihan dari Pemasok', name);
        } else {
          const periodKey = range.to.slice(0, 7);
          t = budgetToTable(await call('budget:vsActual', { periodKey }), periodKey, name);
        }
        if (alive) setTable(t);
      } catch (e) { if (alive) setError((e as Error).message); }
    })();
    return () => { alive = false; };
  }, [tab, range, version]);

  async function save(format: 'xlsx' | 'pdf') {
    const base = { format, from: range.from, to: range.to, asOf: range.to, periodKey: range.to.slice(0, 7) };
    const reportFor: Record<Exclude<Tab, 'advanced'>, Parameters<typeof call<'export:report'>>[1]> = {
      profit: { ...base, report: 'profitLoss' }, balance: { ...base, report: 'balanceSheet' }, cash: { ...base, report: 'cashFlow' },
      invoice: { ...base, report: 'aging', type: 'INVOICE' }, bill: { ...base, report: 'aging', type: 'BILL' }, budget: { ...base, report: 'budget' }
    };
    try {
      const r = await call('export:report', reportFor[tab as Exclude<Tab, 'advanced'>]);
      if (r.filePath) useToast.getState().show('Laporan disimpan');
    } catch (e) { setError((e as Error).message); }
  }

  const btn = 'min-h-[40px] rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-fg';
  return (
    <PageContainer title="Laporan" subtitle="Laporan keuangan siap dilihat dan dicetak" actions={<ChipGroup ariaLabel="Jenis laporan" items={TABS} value={tab} onChange={setTab} />} fit>
      {tab === 'advanced' ? <AdvancedAccountingPage /> : (
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex shrink-0 flex-wrap items-start justify-between gap-3">
            <PeriodPicker onChange={setRange} />
            <div className="mb-3 flex flex-wrap items-center gap-3">
              {balanceNote && (balanceNote.ok
                ? <span className="rounded-sm bg-status-success/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.5px] text-status-success-fg">✓ Seimbang</span>
                : <span role="alert" className="rounded-sm bg-status-error/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.5px] text-status-error-fg">⚠ Tidak seimbang, selisih {formatIDR(balanceNote.diff)}</span>)}
              <button type="button" className={btn} onClick={() => save('xlsx')}>Simpan Excel</button>
              <button type="button" className={btn} onClick={() => save('pdf')}>Simpan PDF</button>
            </div>
          </div>
          {error && <p role="alert" className="mb-2 shrink-0 text-status-error-fg">{error}</p>}
          <div className="min-h-0 flex-1">{table && <ReportTable table={table} />}</div>
        </div>
      )}
    </PageContainer>
  );
}
