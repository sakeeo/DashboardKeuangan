import { useEffect, useState } from 'react';
import { trialBalanceToTable } from '@main/services/export/report-tables';
import type { ExportTable } from '@main/services/export/table';
import { PeriodPicker } from '@renderer/components/reports/PeriodPicker';
import { ReportTable } from '@renderer/components/reports/ReportTable';
import { call } from '@renderer/lib/api';
import { toHeader } from '@renderer/lib/report-header';
import { todayLocal } from '@renderer/lib/today';

export function TrialBalanceTab() {
  const [asOf, setAsOf] = useState(todayLocal());
  const [table, setTable] = useState<ExportTable | null>(null);
  const [balanced, setBalanced] = useState(true);

  useEffect(() => {
    void (async () => {
      const name = toHeader(await call('business:getProfile'));
      const tb = await call('report:trialBalance', { asOf });
      setBalanced(tb.balanced); setTable(trialBalanceToTable(tb, name));
    })();
  }, [asOf]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-start gap-4">
        <PeriodPicker onChange={(r) => setAsOf(r.to)} />
        <p className="mb-3 text-sm">{balanced ? '✓ Total debit sama dengan total kredit.' : '⚠ Total debit tidak sama dengan total kredit!'}</p>
      </div>
      <div className="min-h-0 flex-1">{table && <ReportTable table={table} />}</div>
    </div>
  );
}
