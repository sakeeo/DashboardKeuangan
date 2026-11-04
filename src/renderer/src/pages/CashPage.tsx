import { useEffect, useState } from 'react';
import type { FinancialAccountRow } from '@main/services/financial-account.service';
import { EquityModal } from '@renderer/components/cash/EquityModal';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

const KIND_LABEL = { CASH: 'Uang tunai', BANK: 'Rekening bank', EWALLET: 'Dompet digital' } as const;

export function CashPage() {
  const version = useDataVersion((s) => s.version);
  const [rows, setRows] = useState<FinancialAccountRow[]>([]);
  const [equity, setEquity] = useState<'capital' | 'drawing' | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'CASH' | 'BANK' | 'EWALLET'>('BANK');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { void call('financialAccount:list').then(setRows); }, [version]);
  const total = rows.reduce((s, r) => s + r.balance, 0);

  async function add() {
    if (!name.trim()) { setError('Isi nama rekening.'); return; }
    try {
      await call('financialAccount:create', { name: name.trim(), kind });
      setName(''); setAdding(false); setError(null); useDataVersion.getState().bump();
      useToast.getState().show('Rekening ditambahkan');
    } catch (e) { setError((e as Error).message); }
  }

  const btn = 'min-h-[44px] rounded-md border border-slate-border bg-surface px-5 font-semibold hover:border-navy';
  return (
    <PageContainer title="Kas & Rekening">
      <div className="mb-6 flex flex-wrap gap-3">
        <button type="button" className={btn} onClick={() => setEquity('capital')}>Tambah Modal</button>
        <button type="button" className={btn} onClick={() => setEquity('drawing')}>Ambil Uang Pribadi</button>
        <button type="button" className={btn} onClick={() => setAdding((v) => !v)}>Tambah rekening</button>
      </div>
      {adding && (
        <div className="mb-6 rounded-lg border border-slate-border bg-surface p-5">
          <label htmlFor="fa-name" className="mb-2 block text-[15px] font-semibold">Nama rekening</label>
          <input id="fa-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: BRI atau OVO" className="mb-3 min-h-[44px] w-72 rounded-md border border-slate-border px-3" />
          <div className="mb-3"><ChipGroup ariaLabel="Jenis rekening" items={[{ value: 'CASH', label: 'Uang tunai' }, { value: 'BANK', label: 'Rekening bank' }, { value: 'EWALLET', label: 'Dompet digital' }]} value={kind} onChange={setKind} /></div>
          {error && <p role="alert" className="mb-2 text-status-error">{error}</p>}
          <button type="button" onClick={add} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white hover:bg-navy-hover">Simpan</button>
        </div>
      )}
      <section className="rounded-lg border border-slate-border bg-surface p-6" aria-label="Daftar rekening">
        <p className="mb-4 text-sm text-slate-secondary">Total uang Anda sekarang</p>
        <p className="mb-5 font-mono text-[30px] font-semibold">{formatIDR(total)}</p>
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-4 border-t border-slate-divider py-3.5">
            <div className="flex-1"><b className="block text-[15px]">{r.name}</b><small className="text-[13px] text-slate-secondary">{KIND_LABEL[r.kind]}</small></div>
            <span className="font-mono text-[15px] font-medium">{formatIDR(r.balance)}</span>
          </div>
        ))}
      </section>
      <EquityModal open={equity !== null} mode={equity ?? 'capital'} onClose={() => setEquity(null)} />
    </PageContainer>
  );
}
