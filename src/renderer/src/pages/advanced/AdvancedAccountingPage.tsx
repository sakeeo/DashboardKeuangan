import { useState } from 'react';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useIsBasic, useLicense } from '@renderer/stores/license';
import { ChartOfAccountsTab } from './ChartOfAccountsTab';
import { ClosingTab } from './ClosingTab';
import { JournalTab } from './JournalTab';
import { LedgerTab } from './LedgerTab';
import { TrialBalanceTab } from './TrialBalanceTab';

type Sub = 'ledger' | 'tb' | 'journal' | 'coa' | 'closing';
const ITEMS: { value: Sub; label: string }[] = [{ value: 'ledger', label: 'Buku Besar' }, { value: 'tb', label: 'Neraca Saldo' }, { value: 'journal', label: 'Buku Jurnal' }, { value: 'coa', label: 'Bagan Akun' }, { value: 'closing', label: 'Tutup Buku & Kunci Periode' }];

export function AdvancedAccountingPage() {
  const basic = useIsBasic();
  // Tutup buku tetap terbuka di Basic; tab lain khusus Advance.
  const [sub, setSub] = useState<Sub>(basic ? 'closing' : 'ledger');
  const locked = (v: Sub) => basic && v !== 'closing';
  const items = ITEMS.map((i) => (locked(i.value) ? { ...i, label: `${i.label} · Advance` } : i));
  const change = (v: Sub) => { if (locked(v)) useLicense.getState().openUpgrade(); else setSub(v); };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-4">
        <ChipGroup ariaLabel="Bagian akuntansi lanjutan" value={sub} onChange={change} items={items} />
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
