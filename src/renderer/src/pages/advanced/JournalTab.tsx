import { useCallback, useEffect, useState } from 'react';
import type { AccountRow } from '@main/services/accounting/account.service';
import type { JournalListRow } from '@main/services/reporting/journal-query.service';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { useToast } from '@renderer/components/shared/Toast';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { call } from '@renderer/lib/api';
import { formatAmountCell } from '@renderer/lib/report-format';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';

interface Line { accountId: string; debit: number; credit: number }
type Query = { page: number; pageSize: number; sort?: { key: string; dir: 'asc' | 'desc' }; search: string };
type SortKey = 'date' | 'number' | 'total' | 'description';

export function JournalTab() {
  const version = useDataVersion((s) => s.version);
  const [query, setQuery] = useState<Query | null>(null);
  const [rows, setRows] = useState<JournalListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [detail, setDetail] = useState<{ row: JournalListRow; lines: { code: string; name: string; debit: number; credit: number }[] } | null>(null);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [form, setForm] = useState<{ date: string; description: string; lines: Line[] }>({ date: todayLocal(), description: '', lines: [{ accountId: '', debit: 0, credit: 0 }, { accountId: '', debit: 0, credit: 0 }] });
  const [error, setError] = useState<string | null>(null);
  const [toReverse, setToReverse] = useState<JournalListRow | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(() => {
    if (!query) return;
    void call('journal:list', {
      q: query.search || undefined, limit: query.pageSize, offset: query.page * query.pageSize,
      sort: query.sort ? { key: query.sort.key as SortKey, dir: query.sort.dir } : undefined
    }).then((r) => { setRows(r.rows); setTotal(r.total); });
  }, [query]);
  useEffect(() => { load(); }, [load, version]);
  useEffect(() => { void call('coa:getAccounts').then(setAccounts); }, [version]);

  const sumD = form.lines.reduce((s, l) => s + l.debit, 0); const sumC = form.lines.reduce((s, l) => s + l.credit, 0);
  const setLine = (i: number, p: Partial<Line>) => setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) }));

  async function show(row: JournalListRow) { setDetail({ row, lines: await call('journal:getLines', { journalId: row.id }) }); }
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

  const columns: Column<JournalListRow>[] = [
    { key: 'number', header: 'No. Jurnal', sortable: true, width: '160px', cell: (r) => <button type="button" className="font-mono underline" onClick={() => show(r)}>{r.number}</button> },
    { key: 'date', header: 'Tanggal', sortable: true, width: '120px', cell: (r) => r.date },
    { key: 'description', header: 'Keterangan', sortable: true, cell: (r) => r.description },
    { key: 'total', header: 'Total', sortable: true, align: 'right', width: '150px', cell: (r) => formatAmountCell(r.total) },
    { key: 'status', header: 'Status', width: '110px', cell: (r) => r.status },
    { key: 'action', header: 'Aksi', width: '90px', cell: (r) => (r.status === 'POSTED'
      ? <button type="button" className="font-semibold underline" onClick={() => setToReverse(r)}>Balik</button> : null) }
  ];

  const input = 'min-h-[40px] rounded-md border border-line bg-surface px-2';
  return (
    <div className="flex h-full min-h-0 gap-6">
      <div className="min-w-0 flex-1">
        <DataTable caption="Buku jurnal" mode="server" columns={columns} rows={rows} rowKey={(r) => r.id} pageSize="fit" emptyText="Belum ada jurnal."
          server={{ total, page: query?.page ?? 0, sort: query?.sort, search: query?.search ?? '', onChange: setQuery }} />
      </div>
      <aside className="w-[420px] shrink-0 overflow-y-auto rounded-lg border border-line bg-surface p-4">
        <h3 className="mb-3 text-lg">Jurnal manual</h3>
        <div className="mb-3 flex flex-wrap gap-3">
          <input aria-label="Tanggal jurnal" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={input} />
          <input aria-label="Keterangan jurnal" placeholder="Keterangan" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${input} min-w-0 flex-1`} />
        </div>
        {form.lines.map((l, i) => (
          <div key={i} className="mb-2 flex gap-2">
            <select aria-label={`Akun baris ${i + 1}`} value={l.accountId} onChange={(e) => setLine(i, { accountId: e.target.value })} className={`${input} min-w-0 flex-1`}>
              <option value="">Pilih akun…</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
            </select>
            <input aria-label={`Debit baris ${i + 1}`} type="number" min={0} placeholder="Debit" value={l.debit || ''} onChange={(e) => setLine(i, { debit: Number(e.target.value), credit: 0 })} className={`${input} w-24`} />
            <input aria-label={`Kredit baris ${i + 1}`} type="number" min={0} placeholder="Kredit" value={l.credit || ''} onChange={(e) => setLine(i, { credit: Number(e.target.value), debit: 0 })} className={`${input} w-24`} />
          </div>
        ))}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className="font-semibold underline" onClick={() => setForm((f) => ({ ...f, lines: [...f.lines, { accountId: '', debit: 0, credit: 0 }] }))}>+ Baris</button>
          <span className={sumD === sumC && sumD > 0 ? 'text-accent-fg' : 'text-status-error-fg'}>Debit {formatAmountCell(sumD)} · Kredit {formatAmountCell(sumC)}</span>
        </div>
        <button type="button" disabled={sumD !== sumC || sumD === 0 || !form.description.trim()} onClick={post} className="mt-3 min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary disabled:opacity-40">Posting jurnal</button>
        {error && <p role="alert" className="mt-3 text-status-error-fg">{error}</p>}
      </aside>
      {detail && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-scrim/55 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="jd-title" className="w-full max-w-[600px] rounded-lg bg-surface p-6 shadow-lg">
            <h2 id="jd-title" className="mb-1 text-lg">Jurnal {detail.row.number}</h2>
            <p className="mb-3 text-sm text-fg-muted">{detail.row.date} · {detail.row.description}</p>
            <table className="w-full text-sm"><tbody>{detail.lines.map((l, i) => (
              <tr key={i} className="border-t border-divider"><td className="py-1.5 font-mono">{l.code}</td><td>{l.name}</td><td className="text-right font-mono">{l.debit ? formatAmountCell(l.debit) : ''}</td><td className="text-right font-mono">{l.credit ? formatAmountCell(l.credit) : ''}</td></tr>))}</tbody></table>
            <div className="mt-4 flex justify-end"><button type="button" onClick={() => setDetail(null)} className="min-h-[40px] rounded-md border border-line px-5 font-semibold hover:border-fg">Tutup</button></div>
          </div>
        </div>
      )}
      <ConfirmDialog open={!!toReverse} title="Balik jurnal ini?" confirmLabel="Ya, balik" onConfirm={reverse} onCancel={() => setToReverse(null)} message="Dibuat jurnal pembalik; jurnal asli tidak dihapus.">
        <label htmlFor="rev-reason" className="mb-2 block font-semibold">Alasan</label>
        <input id="rev-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-[44px] w-full rounded-md border border-line px-3" />
      </ConfirmDialog>
    </div>
  );
}
