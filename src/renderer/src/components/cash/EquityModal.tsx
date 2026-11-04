import { useEffect, useState } from 'react';
import type { FinancialAccountRow } from '@main/services/financial-account.service';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { CurrencyInput } from '@renderer/components/shared/CurrencyInput';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { newKey } from '@renderer/lib/quick-entry';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

export function EquityModal({ open, mode, onClose }: { open: boolean; mode: 'capital' | 'drawing'; onClose: () => void }) {
  const isCapital = mode === 'capital';
  const [accounts, setAccounts] = useState<FinancialAccountRow[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [key, setKey] = useState(newKey());

  useEffect(() => {
    if (!open) return;
    setAmount(0); setNote(''); setError(undefined); setServerError(null); setKey(newKey());
    void call('financialAccount:list').then((a) => { setAccounts(a); setAccountId(a[0]?.id ?? null); });
  }, [open]);

  if (!open) return null;

  async function save() {
    if (!(amount > 0)) { setError('Isi jumlah uang lebih dari 0.'); return; }
    if (!accountId) { setServerError('Pilih rekening.'); return; }
    setError(undefined);
    try {
      const payload = { date: todayLocal(), amount, financialAccountId: accountId, description: note.trim() || undefined, idempotencyKey: key };
      await call(isCapital ? 'equity:injectCapital' : 'equity:withdrawDrawings', payload);
      onClose(); useDataVersion.getState().bump();
      useToast.getState().show(`${isCapital ? 'Modal bertambah' : 'Uang pribadi diambil'}: ${formatIDR(amount)}`);
    } catch (e) { setServerError((e as Error).message); }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="eq-title" className="w-full max-w-[520px] rounded-lg bg-surface p-7 shadow-lg">
        <h2 id="eq-title" className="text-[22px]">{isCapital ? 'Tambah Modal' : 'Ambil Uang Pribadi'}</h2>
        <p className="mb-5 text-sm text-slate-secondary">{isCapital ? 'Uang pribadi Anda yang dimasukkan ke usaha.' : 'Uang pribadi tidak dihitung sebagai biaya usaha.'}</p>
        <div className="space-y-5">
          <CurrencyInput label="Berapa jumlahnya?" value={amount} onChange={setAmount} error={error} />
          <div>
            <span className="mb-2 block text-[15px] font-semibold">{isCapital ? 'Uangnya masuk ke mana?' : 'Diambil dari mana?'}</span>
            <ChipGroup ariaLabel="Rekening" items={accounts.map((a) => ({ value: a.id, label: a.name }))} value={accountId} onChange={setAccountId} />
          </div>
          <div>
            <label htmlFor="eq-note" className="mb-2 block text-[15px] font-semibold">Catatan <span className="font-normal text-slate-secondary">(boleh dikosongkan)</span></label>
            <input id="eq-note" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-[48px] w-full rounded-md border border-slate-border px-3.5 outline-none focus:border-navy" />
          </div>
          {serverError && <p role="alert" className="text-status-error">{serverError}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-md border border-slate-border px-5 font-semibold hover:border-navy">Batal</button>
          <button type="button" onClick={save} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white hover:bg-navy-hover">Simpan</button>
        </div>
      </div>
    </div>
  );
}
