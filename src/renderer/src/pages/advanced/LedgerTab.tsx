import { useEffect, useState } from 'react';
import type { AccountRow } from '@main/services/accounting/account.service';
import { ledgerToTable } from '@main/services/export/report-tables';
import type { ExportTable } from '@main/services/export/table';
import { PeriodPicker } from '@renderer/components/reports/PeriodPicker';
import { ReportTable } from '@renderer/components/reports/ReportTable';
import { call } from '@renderer/lib/api';
import { toHeader } from '@renderer/lib/report-header';
import { todayLocal } from '@renderer/lib/today';

export function LedgerTab() {
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [accountId, setAccountId] = useState('');
  const [range, setRange] = useState({ from: todayLocal().slice(0, 8) + '01', to: todayLocal() });
  const [table, setTable] = useState<ExportTable | null>(null);

  useEffect(() => { void call('coa:getAccounts').then((a) => { setAccounts(a); setAccountId(a[0]?.id ?? ''); }); }, []);
  useEffect(() => {
    if (!accountId) return;
    void (async () => {
      const name = toHeader(await call('business:getProfile'));
      setTable(ledgerToTable(await call('ledger:get', { accountId, ...range }), range.from, range.to, name));
    })();
  }, [accountId, range]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-start gap-4">
        <div className="mb-3 flex items-center gap-2">
          <label htmlFor="ledger-acc" className="text-[15px] font-semibold">Akun</label>
          <select id="ledger-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)} className="min-h-[40px] rounded-md border border-line bg-surface px-3">
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
          </select>
        </div>
        <PeriodPicker onChange={setRange} />
      </div>
      <div className="min-h-0 flex-1">{table && <ReportTable table={table} />}</div>
    </div>
  );
}
