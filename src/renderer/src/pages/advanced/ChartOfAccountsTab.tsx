import { useEffect, useState } from 'react';
import type { AccountRow } from '@main/services/accounting/account.service';
import { useToast } from '@renderer/components/shared/Toast';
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

  const input = 'min-h-[40px] rounded-md border border-slate-border px-2';
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <input aria-label="Kode akun" placeholder="Kode (4 digit)" value={code} onChange={(e) => setCode(e.target.value)} className={`${input} w-36`} />
        <input aria-label="Nama akun" placeholder="Nama akun" value={name} onChange={(e) => setName(e.target.value)} className={`${input} w-64`} />
        <select aria-label="Tipe akun" value={type} onChange={(e) => setType(e.target.value as typeof type)} className={input}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        <button type="button" onClick={add} className="min-h-[40px] rounded-md bg-navy px-4 font-semibold text-white">Tambah akun</button>
      </div>
      {error && <p role="alert" className="text-status-error">{error}</p>}
      <table className="w-full rounded-lg border border-slate-border bg-surface text-sm">
        <thead><tr className="bg-background text-left"><th className="p-2">Kode</th><th>Nama</th><th>Tipe</th><th>Saldo normal</th><th /></tr></thead>
        <tbody>{rows.map((a) => (
          <tr key={a.id} className="border-t border-slate-divider"><td className="p-2 font-mono">{a.code}</td><td>{a.name}</td><td>{a.type}</td><td>{a.normal}</td>
            <td>{a.isSystem ? <span className="text-xs text-slate-secondary">Akun sistem</span> : <button type="button" className="underline" onClick={() => toggle(a)}>{a.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>}</td></tr>))}</tbody>
      </table>
    </div>
  );
}
