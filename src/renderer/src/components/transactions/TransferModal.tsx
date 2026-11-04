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

export function TransferModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [accounts, setAccounts] = useState<FinancialAccountRow[]>([]);
  const [amount, setAmount] = useState(0);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | undefined>();
  const [key, setKey] = useState(newKey());

  useEffect(() => {
    if (!open) return;
    setAmount(0); setFrom(null); setTo(null); setError(null); setAmountError(undefined); setKey(newKey());
    void call('financialAccount:list').then(setAccounts);
  }, [open]);

  if (!open) return null;

  async function save() {
    setAmountError(amount > 0 ? undefined : 'Isi jumlah uang lebih dari 0.');
    if (!(amount > 0)) return;
    if (!from || !to || from === to) { setError('Pilih dua rekening yang berbeda.'); return; }
    try {
      const res = await call('transaction:create', { type: 'TRANSFER', date: todayLocal(), amount, fromFinancialAccountId: from, toFinancialAccountId: to, idempotencyKey: key });
      onClose();
      useDataVersion.getState().bump();
      useToast.getState().show(`Uang ${formatIDR(amount)} sudah dipindahkan`, {
        undo: () => { void call('transaction:reverse', { id: res.transactionId, reason: 'Dibatalkan pengguna' }).then(() => useDataVersion.getState().bump()); }
      });
    } catch (e) { setError((e as Error).message); }
  }

  const items = accounts.map((a) => ({ value: a.id, label: a.name }));
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-scrim/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="tr-title" className="w-full max-w-[540px] rounded-lg bg-surface p-7 shadow-lg">
        <h2 id="tr-title" className="mb-5 text-[22px]">Pindah Uang</h2>
        <div className="space-y-5">
          <CurrencyInput label="Berapa jumlahnya?" value={amount} onChange={setAmount} error={amountError} />
          <div><span className="mb-2 block text-[15px] font-semibold">Dari mana?</span><ChipGroup ariaLabel="Dari rekening" items={items} value={from} onChange={setFrom} /></div>
          <div><span className="mb-2 block text-[15px] font-semibold">Ke mana?</span><ChipGroup ariaLabel="Ke rekening" items={items} value={to} onChange={setTo} /></div>
          {error && <p role="alert" className="text-status-error-fg">{error}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg">Batal</button>
          <button type="button" onClick={save} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">Pindahkan</button>
        </div>
      </div>
    </div>
  );
}
