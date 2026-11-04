import { useEffect, useState } from 'react';
import type { AccountRow } from '@main/services/accounting/account.service';
import type { PartyRow } from '@main/services/party.service';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { addDaysIso, todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

interface Line { accountId: string | null; itemName: string; quantity: number; unitPrice: number }
const emptyLine = (): Line => ({ accountId: null, itemName: '', quantity: 1, unitPrice: 0 });

export function NewDocumentModal({ open, type, onClose }: { open: boolean; type: 'INVOICE' | 'BILL'; onClose: () => void }) {
  const isInvoice = type === 'INVOICE';
  const [parties, setParties] = useState<PartyRow[]>([]);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [partyId, setPartyId] = useState<string | null>(null);
  const [newParty, setNewParty] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [dueDate, setDueDate] = useState(addDaysIso(todayLocal(), 30));
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [error, setError] = useState<string | null>(null);

  const loadParties = () => call('party:list', { role: isInvoice ? 'CUSTOMER' : 'VENDOR' }).then(setParties);

  useEffect(() => {
    if (!open) return;
    setPartyId(null); setNewParty(''); setLines([emptyLine()]); setError(null);
    setDate(todayLocal()); setDueDate(addDaysIso(todayLocal(), 30));
    void loadParties();
    void call('coa:getAccounts').then((all) => setAccounts(all.filter((a) => isInvoice
      ? a.type === 'REVENUE' : a.type === 'EXPENSE' || ['1401', '1501', '1503'].includes(a.code))));
  }, [open, isInvoice]);

  if (!open) return null;

  const total = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const patch = (i: number, p: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));

  async function addParty() {
    if (!newParty.trim()) return;
    const p = await call('party:create', { name: newParty.trim(), partyType: isInvoice ? 'CUSTOMER' : 'VENDOR' });
    setNewParty(''); await loadParties(); setPartyId(p.id);
  }

  async function save() {
    const valid = partyId && lines.every((l) => l.accountId && l.itemName.trim() && l.quantity > 0 && l.unitPrice > 0);
    if (!valid) { setError('Lengkapi pihak dan semua baris (nama, jumlah, harga, jenis).'); return; }
    try {
      const mapped = lines.map((l) => ({ itemName: l.itemName.trim(), quantity: l.quantity, unitPrice: l.unitPrice }));
      if (isInvoice) {
        await call('invoice:create', { partyId: partyId!, date, dueDate, lines: lines.map((l, i) => ({ revenueAccountId: l.accountId!, ...mapped[i] })) });
      } else {
        await call('bill:create', { partyId: partyId!, date, dueDate, lines: lines.map((l, i) => ({ accountId: l.accountId!, ...mapped[i] })) });
      }
      onClose(); useDataVersion.getState().bump();
      useToast.getState().show(isInvoice ? 'Tagihan ke pelanggan tersimpan' : 'Tagihan dari pemasok tersimpan');
    } catch (e) { setError((e as Error).message); }
  }

  const input = 'min-h-[44px] rounded-md border border-slate-border px-3 outline-none focus:border-navy';
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="nd-title" className="max-h-[94vh] w-full max-w-[640px] overflow-y-auto rounded-lg bg-surface p-7 shadow-lg">
        <h2 id="nd-title" className="mb-5 text-[22px]">{isInvoice ? 'Tambah Tagihan ke Pelanggan' : 'Tambah Tagihan dari Pemasok'}</h2>
        <div className="space-y-5">
          <div>
            <span className="mb-2 block text-[15px] font-semibold">{isInvoice ? 'Pelanggan' : 'Pemasok'}</span>
            <ChipGroup ariaLabel={isInvoice ? 'Pelanggan' : 'Pemasok'} items={parties.map((p) => ({ value: p.id, label: p.name }))} value={partyId} onChange={setPartyId} />
            <div className="mt-2 flex gap-2">
              <input aria-label="Nama baru" placeholder={isInvoice ? 'Nama pelanggan baru' : 'Nama pemasok baru'} value={newParty} onChange={(e) => setNewParty(e.target.value)} className={`${input} flex-1`} />
              <button type="button" onClick={addParty} className="min-h-[44px] rounded-md border border-slate-border px-4 font-semibold hover:border-navy">Tambah</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="text-[15px] font-semibold">Tanggal<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} mt-2 w-full`} /></label>
            <label className="text-[15px] font-semibold">Jatuh tempo<input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={`${input} mt-2 w-full`} /></label>
          </div>
          {lines.map((l, i) => (
            <fieldset key={i} className="rounded-md border border-slate-divider p-4">
              <legend className="px-1 text-sm font-semibold text-slate-subtle">Baris {i + 1}</legend>
              <div className="grid grid-cols-6 gap-3">
                <input aria-label={`Nama barang ${i + 1}`} placeholder="Nama barang / jasa" value={l.itemName} onChange={(e) => patch(i, { itemName: e.target.value })} className={`${input} col-span-6`} />
                <input aria-label={`Jumlah ${i + 1}`} type="number" min={1} value={l.quantity} onChange={(e) => patch(i, { quantity: Number(e.target.value) })} className={`${input} col-span-2`} />
                <input aria-label={`Harga satuan ${i + 1}`} type="number" min={0} placeholder="Harga satuan" value={l.unitPrice || ''} onChange={(e) => patch(i, { unitPrice: Number(e.target.value) })} className={`${input} col-span-4`} />
              </div>
              <div className="mt-3"><ChipGroup ariaLabel={`Jenis baris ${i + 1}`} items={accounts.map((a) => ({ value: a.id, label: a.name }))} value={l.accountId} onChange={(v) => patch(i, { accountId: v })} /></div>
            </fieldset>
          ))}
          <button type="button" onClick={() => setLines((ls) => [...ls, emptyLine()])} className="font-semibold text-sage-dark underline">+ Tambah baris</button>
          <p className="text-[15px]">Total: <b className="font-mono">{formatIDR(total)}</b></p>
          {error && <p role="alert" className="text-status-error">{error}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-md border border-slate-border px-5 font-semibold hover:border-navy">Batal</button>
          <button type="button" onClick={save} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white hover:bg-navy-hover">Simpan</button>
        </div>
      </div>
    </div>
  );
}
