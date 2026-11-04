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
    <div>
      <p className="mb-4 text-sm text-slate-secondary">Bagian ini untuk pengguna yang paham pembukuan (akuntan). Pencatatan harian tidak memerlukannya.</p>
      <div className="mb-5">
        <ChipGroup ariaLabel="Bagian akuntansi lanjutan" value={sub} onChange={setSub}
          items={[{ value: 'ledger', label: 'Buku Besar' }, { value: 'tb', label: 'Neraca Saldo' }, { value: 'journal', label: 'Buku Jurnal' }, { value: 'coa', label: 'Bagan Akun' }, { value: 'closing', label: 'Tutup Buku & Kunci Periode' }]} />
      </div>
      {sub === 'ledger' && <LedgerTab />}
      {sub === 'tb' && <TrialBalanceTab />}
      {sub === 'journal' && <JournalTab />}
      {sub === 'coa' && <ChartOfAccountsTab />}
      {sub === 'closing' && <ClosingTab />}
    </div>
  );
}
