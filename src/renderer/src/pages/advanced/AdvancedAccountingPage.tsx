import { useState } from 'react';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { ChartOfAccountsTab } from './ChartOfAccountsTab';
import { ClosingTab } from './ClosingTab';
import { JournalTab } from './JournalTab';
import { LedgerTab } from './LedgerTab';
import { TrialBalanceTab } from './TrialBalanceTab';

type Sub = 'ledger' | 'tb' | 'journal' | 'coa' | 'closing';

export function AdvancedAccountingPage() {
  const [sub, setSub] = useState<Sub>('ledger');
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-4">
        <ChipGroup ariaLabel="Bagian akuntansi lanjutan" value={sub} onChange={setSub}
          items={[{ value: 'ledger', label: 'Buku Besar' }, { value: 'tb', label: 'Neraca Saldo' }, { value: 'journal', label: 'Buku Jurnal' }, { value: 'coa', label: 'Bagan Akun' }, { value: 'closing', label: 'Tutup Buku & Kunci Periode' }]} />
        <p className="text-sm text-fg-muted">Untuk pengguna yang paham pembukuan (akuntan). Pencatatan harian tidak memerlukannya.</p>
      </div>
      <div className="min-h-0 flex-1">
        {sub === 'ledger' && <LedgerTab />}
        {sub === 'tb' && <TrialBalanceTab />}
        {sub === 'journal' && <JournalTab />}
        {sub === 'coa' && <ChartOfAccountsTab />}
        {sub === 'closing' && <ClosingTab />}
      </div>
    </div>
  );
}
