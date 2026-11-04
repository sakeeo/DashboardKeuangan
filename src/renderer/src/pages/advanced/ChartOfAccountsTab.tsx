import { useEffect, useState } from 'react';
import type { AccountRow } from '@main/services/accounting/account.service';
import { useToast } from '@renderer/components/shared/Toast';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';

const TYPES = ['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE'] as const;

export function ChartOfAccountsTab() {
  const version = useDataVersion((s) => s.version);
  const [rows, setRows] = useState<AccountRow[]>([]);
  const [code, setCode] = useState(''); const [name, setName] = useState('');
  const [type, setType] = useState<(typeof TYPES)[number]>('EXPENSE');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { void call('coa:getAccounts').then(setRows); }, [version]);

  async function add() {
    try { await call('coa:createAccount', { code, name, type }); setCode(''); setName(''); setError(null); useDataVersion.getState().bump(); useToast.getState().show('Akun ditambahkan'); }
    catch (e) { setError((e as Error).message); }
  }
  async function toggle(a: AccountRow) {
    try { await call('coa:setActive', { id: a.id, active: !a.isActive }); useDataVersion.getState().bump(); } catch (e) { setError((e as Error).message); }
  }

  const columns: Column<AccountRow>[] = [
    { key: 'code', header: 'Kode', sortable: true, width: '110px', sortValue: (a) => a.code, cell: (a) => a.code },
    { key: 'name', header: 'Nama', sortable: true, sortValue: (a) => a.name, cell: (a) => a.name },
    { key: 'type', header: 'Tipe', sortable: true, width: '130px', sortValue: (a) => a.type, cell: (a) => a.type },
    { key: 'normal', header: 'Saldo normal', width: '140px', cell: (a) => a.normal },
    { key: 'action', header: 'Aksi', width: '140px', cell: (a) => (a.isSystem
      ? <span className="text-xs text-fg-muted">Akun sistem</span>
      : <button type="button" className="underline" onClick={() => toggle(a)}>{a.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>) }
  ];

  const input = 'min-h-[40px] w-full rounded-md border border-line bg-surface px-2';
  return (
    <div className="flex h-full min-h-0 gap-6">
      <div className="min-w-0 flex-1">
        <DataTable caption="Bagan akun" columns={columns} rows={rows} rowKey={(a) => a.id} pageSize="fit"
          searchText={(a) => `${a.code} ${a.name} ${a.type}`} defaultSort={{ key: 'code', dir: 'asc' }} emptyText="Belum ada akun." />
      </div>
      <aside className="w-[320px] shrink-0 space-y-3 overflow-y-auto rounded-xl border border-line bg-surface shadow-card p-4">
        <p className="font-semibold">Tambah akun</p>
        <input aria-label="Kode akun" placeholder="Kode (4 digit)" value={code} onChange={(e) => setCode(e.target.value)} className={input} />
        <input aria-label="Nama akun" placeholder="Nama akun" value={name} onChange={(e) => setName(e.target.value)} className={input} />
        <select aria-label="Tipe akun" value={type} onChange={(e) => setType(e.target.value as typeof type)} className={input}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        {error && <p role="alert" className="text-status-error-fg">{error}</p>}
        <button type="button" onClick={add} className="min-h-[40px] rounded-md bg-primary px-4 font-semibold text-on-primary">Tambah akun</button>
      </aside>
    </div>
  );
}
