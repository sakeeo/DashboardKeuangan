import { useEffect, useState } from 'react';
import type { FinancialAccountRow } from '@main/services/financial-account.service';
import { FinancialSummaryCard } from '@renderer/components/dashboard/FinancialSummaryCard';
import { EquityModal } from '@renderer/components/cash/EquityModal';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useToast } from '@renderer/components/shared/Toast';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';
import { useReadOnly } from '@renderer/stores/license';
import { formatIDR } from '@shared/money';

const KIND_LABEL = { CASH: 'Uang tunai', BANK: 'Rekening bank', EWALLET: 'Dompet digital' } as const;

export function CashPage() {
  const version = useDataVersion((s) => s.version);
  const readOnly = useReadOnly();
  const [rows, setRows] = useState<FinancialAccountRow[]>([]);
  const [equity, setEquity] = useState<'capital' | 'drawing' | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'CASH' | 'BANK' | 'EWALLET'>('BANK');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { void call('financialAccount:list').then(setRows); }, [version]);
  const total = rows.reduce((s, r) => s + r.balance, 0);
  const sum = (k: FinancialAccountRow['kind']) => rows.filter((r) => r.kind === k).reduce((s, r) => s + r.balance, 0);

  async function add() {
    if (!name.trim()) { setError('Isi nama rekening.'); return; }
    try {
      await call('financialAccount:create', { name: name.trim(), kind });
      setName(''); setAdding(false); setError(null); useDataVersion.getState().bump();
      useToast.getState().show('Rekening ditambahkan');
    } catch (e) { setError((e as Error).message); }
  }

  const columns: Column<FinancialAccountRow>[] = [
    { key: 'name', header: 'Rekening', sortable: true, sortValue: (r) => r.name, cell: (r) => r.name },
    { key: 'kind', header: 'Jenis', sortable: true, width: '180px', sortValue: (r) => KIND_LABEL[r.kind], cell: (r) => KIND_LABEL[r.kind] },
    { key: 'balance', header: 'Saldo', sortable: true, align: 'right', width: '180px', sortValue: (r) => r.balance, cell: (r) => formatIDR(r.balance) }
  ];

  const btn = 'min-h-[44px] w-full rounded-md border border-line bg-surface px-5 font-semibold hover:border-fg';
  return (
    <PageContainer title="Kas & Rekening" subtitle="Saldo uang tunai, bank, dan dompet digital" fit>
      <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="grid shrink-0 grid-cols-2 gap-4 lg:grid-cols-4">
        <FinancialSummaryCard label="Total Uang" value={formatIDR(total)} thumb="blue" hint={`${rows.length} kas dan rekening`} />
        <FinancialSummaryCard label="Uang Tunai" value={formatIDR(sum('CASH'))} thumb="green" />
        <FinancialSummaryCard label="Rekening Bank" value={formatIDR(sum('BANK'))} thumb="teal" />
        <FinancialSummaryCard label="Dompet Digital" value={formatIDR(sum('EWALLET'))} thumb="orange" />
      </div>
      <div className="flex min-h-0 flex-1 gap-4">
        <div className="min-w-0 flex-1">
          <DataTable caption="Daftar rekening" columns={columns} rows={rows} rowKey={(r) => r.id} pageSize="fit"
            searchText={(r) => `${r.name} ${KIND_LABEL[r.kind]}`} emptyText="Belum ada rekening." />
        </div>
        <aside className="flex w-[340px] shrink-0 flex-col gap-3 overflow-y-auto">
          <button type="button" className={`${btn} disabled:opacity-60`} disabled={readOnly} onClick={() => setEquity('capital')}>Tambah Modal</button>
          <button type="button" className={`${btn} disabled:opacity-60`} disabled={readOnly} onClick={() => setEquity('drawing')}>Ambil Uang Pribadi</button>
          <button type="button" className={`${btn} disabled:opacity-60`} disabled={readOnly} onClick={() => setAdding((v) => !v)}>Tambah rekening</button>
          {adding && (
            <div className="rounded-xl border border-line bg-surface shadow-card p-4">
              <label htmlFor="fa-name" className="mb-2 block text-[15px] font-semibold">Nama rekening</label>
              <input id="fa-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: BRI atau OVO" className="mb-3 min-h-[44px] w-full rounded-md border border-line px-3" />
              <div className="mb-3"><ChipGroup ariaLabel="Jenis rekening" items={[{ value: 'CASH', label: 'Uang tunai' }, { value: 'BANK', label: 'Rekening bank' }, { value: 'EWALLET', label: 'Dompet digital' }]} value={kind} onChange={setKind} /></div>
              {error && <p role="alert" className="mb-2 text-status-error-fg">{error}</p>}
              <button type="button" onClick={add} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">Simpan</button>
            </div>
          )}
        </aside>
      </div>
      </div>
      <EquityModal open={equity !== null} mode={equity ?? 'capital'} onClose={() => setEquity(null)} />
    </PageContainer>
  );
}
