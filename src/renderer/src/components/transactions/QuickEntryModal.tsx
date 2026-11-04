import { useEffect, useState } from 'react';
import type { CategoryRow } from '@main/services/transaction.service';
import type { FinancialAccountRow } from '@main/services/financial-account.service';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { CurrencyInput } from '@renderer/components/shared/CurrencyInput';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { newKey, useQuickEntry, validateQuickEntry } from '@renderer/lib/quick-entry';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

const QUICK_AMOUNTS = [{ label: '100 rb', v: 100_000 }, { label: '500 rb', v: 500_000 }, { label: '1 jt', v: 1_000_000 }, { label: '5 jt', v: 5_000_000 }];

function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function QuickEntryModal() {
  const { open, mode, close } = useQuickEntry();
  const isIn = mode === 'in';
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccountRow[]>([]);
  const [amount, setAmount] = useState(0);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [editDate, setEditDate] = useState(false);
  const [errors, setErrors] = useState<{ amount?: string; categoryId?: string; financialAccountId?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [key, setKey] = useState(newKey());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(0); setCategoryId(null); setNote(''); setErrors({}); setServerError(null); setEditDate(false);
    setDate(todayLocal()); setKey(newKey());
    void call('category:list', { type: isIn ? 'INCOME' : 'EXPENSE' }).then(setCategories);
    void call('financialAccount:list').then((a) => { setAccounts(a); setAccountId(a[0]?.id ?? null); });
  }, [open, isIn]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open) return null;

  async function save() {
    const errs = validateQuickEntry({ amount, categoryId, financialAccountId: accountId });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true); setServerError(null);
    try {
      const res = await call('transaction:create', {
        type: isIn ? 'INCOME' : 'EXPENSE', date, amount, categoryId: categoryId!, financialAccountId: accountId!,
        description: note.trim() || undefined, idempotencyKey: key
      });
      close();
      useDataVersion.getState().bump();
      useToast.getState().show(`${isIn ? 'Uang masuk' : 'Uang keluar'} ${formatIDR(amount)} tersimpan`, {
        undo: () => { void call('transaction:reverse', { id: res.transactionId, reason: 'Dibatalkan pengguna' }).then(() => useDataVersion.getState().bump()); }
      });
    } catch (e) {
      setServerError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const label = 'mb-2 block text-[15px] font-semibold';
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="qe-title" className="max-h-[94vh] w-full max-w-[540px] overflow-y-auto rounded-lg bg-surface shadow-lg">
        <div className="px-7 pt-5">
          <h2 id="qe-title" className="text-[22px]">{isIn ? 'Catat Uang Masuk' : 'Catat Uang Keluar'}</h2>
          <p className="text-sm text-slate-secondary">Isi 3 hal saja, sisanya otomatis.</p>
        </div>
        <div className="space-y-5 px-7 py-5">
          <div>
            <CurrencyInput label="Berapa jumlahnya?" value={amount} onChange={setAmount} error={errors.amount} autoFocus />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((q) => (
                <button key={q.v} type="button" onClick={() => setAmount(q.v)}
                  className="min-h-[40px] rounded-full border border-slate-border px-4 text-sm font-semibold text-slate-subtle hover:border-navy hover:text-navy">{q.label}</button>
              ))}
            </div>
          </div>
          <div>
            <span className={label}>{isIn ? 'Dari mana uangnya?' : 'Untuk apa?'}</span>
            <ChipGroup ariaLabel={isIn ? 'Dari mana uangnya?' : 'Untuk apa?'} items={categories.map((c) => ({ value: c.id, label: c.name }))} value={categoryId} onChange={setCategoryId} />
            {errors.categoryId && <div role="alert" className="mt-1.5 text-[13px] font-medium text-status-error">{errors.categoryId}</div>}
          </div>
          <div>
            <span className={label}>{isIn ? 'Uangnya masuk ke mana?' : 'Dibayar dari mana?'}</span>
            <ChipGroup ariaLabel="Rekening" items={accounts.map((a) => ({ value: a.id, label: a.name }))} value={accountId} onChange={setAccountId} />
            {errors.financialAccountId && <div role="alert" className="mt-1.5 text-[13px] font-medium text-status-error">{errors.financialAccountId}</div>}
          </div>
          <div>
            <label htmlFor="qe-note" className={label}>Catatan <span className="font-normal text-slate-secondary">(boleh dikosongkan)</span></label>
            <input id="qe-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Penjualan ke Bu Ani"
              className="min-h-[48px] w-full rounded-md border border-slate-border px-3.5 text-base outline-none focus:border-navy" />
            <div className="mt-1.5 text-[13px] text-slate-secondary">
              Tanggal: {date === todayLocal() ? 'hari ini, ' : ''}{longDate(date)}{' '}
              <button type="button" className="font-semibold text-sage-dark underline" onClick={() => setEditDate((v) => !v)}>Ubah</button>
              {editDate && <input type="date" aria-label="Tanggal" value={date} onChange={(e) => setDate(e.target.value)} className="ml-2 rounded border border-slate-border px-2" />}
            </div>
          </div>
          {serverError && <p role="alert" className="text-status-error">{serverError}</p>}
        </div>
        <p className="mx-7 mb-1 text-[13px] text-slate-secondary">Pembukuan (jurnal) dibuat otomatis dan selalu seimbang.</p>
        <div className="flex justify-end gap-3 border-t border-slate-divider px-7 pb-6 pt-4">
          <button type="button" onClick={close} className="min-h-[44px] rounded-md border border-slate-border px-5 font-semibold hover:border-navy">Batal</button>
          <button type="button" disabled={saving} onClick={save}
            className={`min-h-[44px] max-w-[250px] flex-1 rounded-md px-5 font-semibold text-white disabled:opacity-40 ${isIn ? 'bg-sage hover:bg-sage-dark' : 'bg-navy hover:bg-navy-hover'}`}>Simpan</button>
        </div>
      </div>
    </div>
  );
}
