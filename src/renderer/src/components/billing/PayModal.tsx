import { useEffect, useState } from 'react';
import type { FinancialAccountRow } from '@main/services/financial-account.service';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { CurrencyInput } from '@renderer/components/shared/CurrencyInput';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { validatePayment } from '@renderer/lib/billing';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

export interface PayDoc { id: string; type: 'INVOICE' | 'BILL'; number: string; partyName: string; outstanding: number }

export function PayModal({ open, doc, onClose }: { open: boolean; doc: PayDoc | null; onClose: () => void }) {
  const [accounts, setAccounts] = useState<FinancialAccountRow[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState(doc?.outstanding ?? 0);
  const [error, setError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !doc) return;
    setAmount(doc.outstanding); setError(undefined); setServerError(null);
    void call('financialAccount:list').then((a) => { setAccounts(a); setAccountId(a[0]?.id ?? null); });
  }, [open, doc]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !doc) return null;
  const isInvoice = doc.type === 'INVOICE';

  async function save() {
    const msg = validatePayment(amount, doc!.outstanding);
    setError(msg ?? undefined);
    if (msg) return;
    if (!accountId) { setServerError('Pilih rekening.'); return; }
    setSaving(true); setServerError(null);
    try {
      await call('settlement:pay', { documentType: doc!.type, documentId: doc!.id, date: todayLocal(), financialAccountId: accountId, amount, referenceNumber: undefined });
      onClose();
      useDataVersion.getState().bump();
      useToast.getState().show(`${isInvoice ? 'Pembayaran diterima' : 'Pembayaran dicatat'}: ${formatIDR(amount)}`);
    } catch (e) { setServerError((e as Error).message); } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="pay-title" className="w-full max-w-[520px] rounded-lg bg-surface p-7 shadow-lg">
        <h2 id="pay-title" className="text-[22px]">{isInvoice ? 'Tandai Lunas' : 'Bayar Sekarang'}</h2>
        <p className="mb-5 text-sm text-slate-secondary">{doc.partyName} · {doc.number} · sisa {formatIDR(doc.outstanding)}</p>
        <div className="space-y-5">
          <CurrencyInput label="Jumlah dibayar" value={amount} onChange={setAmount} error={error} />
          <div>
            <span className="mb-2 block text-[15px] font-semibold">{isInvoice ? 'Uangnya masuk ke mana?' : 'Dibayar dari mana?'}</span>
            <ChipGroup ariaLabel="Rekening" items={accounts.map((a) => ({ value: a.id, label: a.name }))} value={accountId} onChange={setAccountId} />
          </div>
          {serverError && <p role="alert" className="text-status-error">{serverError}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-md border border-slate-border px-5 font-semibold hover:border-navy">Batal</button>
          <button type="button" disabled={saving} onClick={save} className="min-h-[44px] rounded-md bg-sage px-5 font-semibold text-white hover:bg-sage-dark disabled:opacity-40">Simpan</button>
        </div>
      </div>
    </div>
  );
}
