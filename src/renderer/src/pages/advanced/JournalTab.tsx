import { useCallback, useEffect, useState } from 'react';
import type { AccountRow } from '@main/services/accounting/account.service';
import type { JournalListRow } from '@main/services/reporting/journal-query.service';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { formatAmountCell } from '@renderer/lib/report-format';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';

interface Line { accountId: string; debit: number; credit: number }

export function JournalTab() {
  const version = useDataVersion((s) => s.version);
  const [rows, setRows] = useState<JournalListRow[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [lines, setLines] = useState<{ code: string; name: string; debit: number; credit: number }[]>([]);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [form, setForm] = useState<{ date: string; description: string; lines: Line[] }>({ date: todayLocal(), description: '', lines: [{ accountId: '', debit: 0, credit: 0 }, { accountId: '', debit: 0, credit: 0 }] });
  const [error, setError] = useState<string | null>(null);
  const [toReverse, setToReverse] = useState<JournalListRow | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(() => { void call('journal:list', { limit: 100 }).then((r) => setRows(r.rows)); }, []);
  useEffect(() => { load(); void call('coa:getAccounts').then(setAccounts); }, [load, version]);

  const sumD = form.lines.reduce((s, l) => s + l.debit, 0); const sumC = form.lines.reduce((s, l) => s + l.credit, 0);
  const setLine = (i: number, p: Partial<Line>) => setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) }));

  async function toggle(id: string) {
    if (open === id) { setOpen(null); return; }
    setLines(await call('journal:getLines', { journalId: id })); setOpen(id);
  }
  async function post() {
    try {
      await call('journal:postManual', { date: form.date, description: form.description, lines: form.lines.filter((l) => l.accountId && (l.debit > 0 || l.credit > 0)) });
      setError(null); setForm((f) => ({ ...f, description: '', lines: f.lines.map(() => ({ accountId: '', debit: 0, credit: 0 })) }));
      useDataVersion.getState().bump(); useToast.getState().show('Jurnal manual diposting');
    } catch (e) { setError((e as Error).message); }
  }
  async function reverse() {
    if (!toReverse) return;
    try { await call('journal:reverse', { journalId: toReverse.id, reason }); setToReverse(null); setReason(''); useDataVersion.getState().bump(); }
    catch (e) { setError((e as Error).message); }
  }

  const input = 'min-h-[40px] rounded-md border border-slate-border px-2';
  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-border bg-surface p-5">
        <h3 className="mb-3 text-lg">Jurnal manual</h3>
        <div className="mb-3 flex flex-wrap gap-3">
          <input aria-label="Tanggal jurnal" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={input} />
          <input aria-label="Keterangan jurnal" placeholder="Keterangan" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${input} flex-1`} />
        </div>
        {form.lines.map((l, i) => (
          <div key={i} className="mb-2 flex gap-2">
            <select aria-label={`Akun baris ${i + 1}`} value={l.accountId} onChange={(e) => setLine(i, { accountId: e.target.value })} className={`${input} flex-1`}>
              <option value="">Pilih akun…</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
            </select>
            <input aria-label={`Debit baris ${i + 1}`} type="number" min={0} placeholder="Debit" value={l.debit || ''} onChange={(e) => setLine(i, { debit: Number(e.target.value), credit: 0 })} className={`${input} w-36`} />
            <input aria-label={`Kredit baris ${i + 1}`} type="number" min={0} placeholder="Kredit" value={l.credit || ''} onChange={(e) => setLine(i, { credit: Number(e.target.value), debit: 0 })} className={`${input} w-36`} />
          </div>
        ))}
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <button type="button" className="font-semibold underline" onClick={() => setForm((f) => ({ ...f, lines: [...f.lines, { accountId: '', debit: 0, credit: 0 }] }))}>+ Baris</button>
          <span className={sumD === sumC && sumD > 0 ? 'text-sage-dark' : 'text-status-error'}>Debit {formatAmountCell(sumD)} · Kredit {formatAmountCell(sumC)}</span>
          <button type="button" disabled={sumD !== sumC || sumD === 0 || !form.description.trim()} onClick={post} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white disabled:opacity-40">Posting jurnal</button>
        </div>
        {error && <p role="alert" className="mt-3 text-status-error">{error}</p>}
      </section>

      <section className="rounded-lg border border-slate-border bg-surface p-5" aria-label="Buku jurnal">
        <h3 className="mb-3 text-lg">Buku jurnal</h3>
        {rows.map((r) => (
          <div key={r.id} className="border-t border-slate-divider py-2.5">
            <div className="flex items-center gap-3 text-sm">
              <button type="button" className="font-mono underline" onClick={() => toggle(r.id)}>{r.number}</button>
              <span className="text-slate-secondary">{r.date}</span><span className="flex-1">{r.description}</span>
              <span className="font-mono">{formatAmountCell(r.total)}</span><span className="text-xs uppercase">{r.status}</span>
              {r.status === 'POSTED' && <button type="button" className="font-semibold underline" onClick={() => setToReverse(r)}>Balik</button>}
            </div>
            {open === r.id && <table className="mt-2 w-full text-sm"><tbody>{lines.map((l, i) => (
              <tr key={i}><td className="py-1 font-mono">{l.code}</td><td>{l.name}</td><td className="text-right font-mono">{l.debit ? formatAmountCell(l.debit) : ''}</td><td className="text-right font-mono">{l.credit ? formatAmountCell(l.credit) : ''}</td></tr>))}</tbody></table>}
          </div>
        ))}
      </section>
      <ConfirmDialog open={!!toReverse} title="Balik jurnal ini?" confirmLabel="Ya, balik" onConfirm={reverse} onCancel={() => setToReverse(null)} message="Dibuat jurnal pembalik; jurnal asli tidak dihapus.">
        <label htmlFor="rev-reason" className="mb-2 block font-semibold">Alasan</label>
        <input id="rev-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-[44px] w-full rounded-md border border-slate-border px-3" />
      </ConfirmDialog>
    </div>
  );
}
