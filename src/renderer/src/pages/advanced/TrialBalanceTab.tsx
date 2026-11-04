import { useEffect, useState } from 'react';
import { trialBalanceToTable } from '@main/services/export/report-tables';
import type { ExportTable } from '@main/services/export/table';
import { PeriodPicker } from '@renderer/components/reports/PeriodPicker';
import { ReportTable } from '@renderer/components/reports/ReportTable';
import { call } from '@renderer/lib/api';
import { todayLocal } from '@renderer/lib/today';

export function TrialBalanceTab() {
  const [asOf, setAsOf] = useState(todayLocal());
  const [table, setTable] = useState<ExportTable | null>(null);
  const [balanced, setBalanced] = useState(true);

  useEffect(() => {
    void (async () => {
      const name = (await call('business:getProfile'))?.name ?? 'Usaha';
      const tb = await call('report:trialBalance', { asOf });
      setBalanced(tb.balanced); setTable(trialBalanceToTable(tb, name));
    })();
  }, [asOf]);

  return (
    <div>
      <PeriodPicker onChange={(r) => setAsOf(r.to)} />
      <p className="mb-3 text-sm">{balanced ? '✓ Total debit sama dengan total kredit.' : '⚠ Total debit tidak sama dengan total kredit!'}</p>
      {table && <ReportTable table={table} />}
    </div>
  );
}
