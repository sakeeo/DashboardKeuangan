import { useEffect, useState } from 'react';
import type { AccountRow } from '@main/services/accounting/account.service';
import type { AssetRow } from '@main/services/asset.service';
import type { BudgetRow } from '@main/services/budget.service';
import type { FinancialAccountRow } from '@main/services/financial-account.service';
import { FinancialSummaryCard } from '@renderer/components/dashboard/FinancialSummaryCard';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { CurrencyInput } from '@renderer/components/shared/CurrencyInput';
import { StatusBadge } from '@renderer/components/shared/StatusBadge';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { validateAsset } from '@renderer/lib/asset-form';
import { budgetColor, budgetLabel } from '@renderer/lib/budget';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { useIsBasic, useLicense, useReadOnly } from '@renderer/stores/license';
import { formatIDR } from '@shared/money';
import { Modal } from '@renderer/components/shared/Modal';

const STATUS: Record<AssetRow['status'], { label: string; tone: 'success' | 'warning' | 'info' }> = {
  ACTIVE: { label: 'Dipakai', tone: 'success' }, FULLY_DEPRECIATED: { label: 'Nilai buku habis', tone: 'info' }, DISPOSED: { label: 'Sudah dijual', tone: 'warning' }
};
const BAR: Record<'success' | 'warning' | 'error', string> = { success: 'bg-status-success', warning: 'bg-status-warning', error: 'bg-status-error' };

export function AssetsPage() {
  const version = useDataVersion((s) => s.version);
  const basic = useIsBasic();
  const readOnly = useReadOnly();
  const [tab, setTab] = useState<'asset' | 'budget'>('asset');
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [fas, setFas] = useState<FinancialAccountRow[]>([]);
  const [budgets, setBudgets] = useState<BudgetRow[]>([]);
  const month = todayLocal().slice(0, 7);

  // form aset
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(''); const [cost, setCost] = useState(0); const [residual, setResidual] = useState(0);
  const [life, setLife] = useState(12); const [assetAcc, setAssetAcc] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // pelepasan
  const [disposing, setDisposing] = useState<AssetRow | null>(null);
  const [proceeds, setProceeds] = useState(0); const [faId, setFaId] = useState<string | null>(null);
  // anggaran
  const [budAcc, setBudAcc] = useState<string | null>(null); const [budAmount, setBudAmount] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    void call('asset:list').then(setAssets);
    void call('coa:getAccounts').then(setAccounts);
    void call('financialAccount:list').then((a) => { setFas(a); setFaId(a[0]?.id ?? null); });
    void call('budget:vsActual', { periodKey: month }).then(setBudgets);
  }, [version, month]);

  const assetAccounts = accounts.filter((a) => ['1501', '1503'].includes(a.code));
  const expenseAccounts = accounts.filter((a) => a.type === 'EXPENSE' && a.code !== '6501');
  const bump = () => useDataVersion.getState().bump();

  async function runDepreciation() {
    try {
      const r = await call('asset:runDepreciation');
      bump(); useToast.getState().show(r.posted ? `${r.posted} penyusutan bulanan dicatat` : 'Penyusutan sudah up to date');
    } catch (e) { setServerError((e as Error).message); }
  }

  async function addAsset() {
    const errs = validateAsset({ name, cost, residual, usefulLifeMonths: life });
    if (!assetAcc) errs.assetAccountId = 'Pilih jenis aset.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      const s = await call('asset:suggestAccounts', { assetAccountId: assetAcc! });
      if (!s.depreciationAccountId || !s.expenseAccountId) { setServerError('Akun penyusutan untuk jenis aset ini belum tersedia.'); return; }
      await call('asset:register', { name: name.trim(), assetAccountId: assetAcc!, depreciationAccountId: s.depreciationAccountId, expenseAccountId: s.expenseAccountId,
        acquisitionDate: todayLocal(), cost, residual, usefulLifeMonths: life });
      setAdding(false); setName(''); setCost(0); setResidual(0); setServerError(null); bump();
      useToast.getState().show('Aset ditambahkan');
    } catch (e) { setServerError((e as Error).message); }
  }

  async function dispose() {
    if (!disposing) return;
    try {
      const r = await call('asset:dispose', { assetId: disposing.id, date: todayLocal(), proceeds, financialAccountId: proceeds > 0 ? faId ?? undefined : undefined });
      setDisposing(null); setProceeds(0); bump();
      useToast.getState().show(r.gainOrLoss === 0 ? 'Aset dilepas' : r.gainOrLoss > 0 ? `Aset dijual, untung ${formatIDR(r.gainOrLoss)}` : `Aset dijual, rugi ${formatIDR(-r.gainOrLoss)}`);
    } catch (e) { setServerError((e as Error).message); }
  }

  async function saveBudget() {
    if (!budAcc || !(budAmount > 0)) { setServerError('Pilih jenis biaya dan isi jumlah anggaran.'); return; }
    try { await call('budget:set', { accountId: budAcc, periodKey: month, amount: budAmount }); setBudAmount(0); setServerError(null); bump(); }
    catch (e) { setServerError((e as Error).message); }
  }

  const assetColumns: Column<AssetRow>[] = [
    { key: 'name', header: 'Aset', sortable: true, sortValue: (a) => a.name, cell: (a) => a.name },
    { key: 'cost', header: 'Harga beli', sortable: true, align: 'right', width: '150px', sortValue: (a) => a.cost, cell: (a) => formatIDR(a.cost) },
    { key: 'life', header: 'Umur (bulan)', sortable: true, align: 'right', width: '130px', sortValue: (a) => a.usefulLifeMonths, cell: (a) => String(a.usefulLifeMonths) },
    { key: 'book', header: 'Nilai buku', sortable: true, align: 'right', width: '150px', sortValue: (a) => a.bookValue, cell: (a) => formatIDR(a.bookValue) },
    { key: 'status', header: 'Status', width: '150px', cell: (a) => <StatusBadge tone={STATUS[a.status].tone}>{STATUS[a.status].label}</StatusBadge> },
    { key: 'action', header: 'Aksi', width: '150px', cell: (a) => (a.status !== 'DISPOSED'
      ? <button type="button" className="text-sm font-semibold underline" onClick={() => setDisposing(a)}>Jual / lepas aset</button> : null) }
  ];
  const budgetColumns: Column<BudgetRow>[] = [
    { key: 'name', header: 'Jenis biaya', sortable: true, width: '220px', sortValue: (b) => b.name, cell: (b) => b.name },
    { key: 'used', header: 'Pemakaian', cell: (b) => (
      <span className="flex items-center gap-2"><span className="h-2 flex-1 overflow-hidden rounded-md bg-divider"><span className={`block h-full ${BAR[budgetColor(b.level)]}`} style={{ width: `${Math.min(100, b.percent)}%` }} /></span><span className="w-12 text-right text-xs">{b.percent}%</span></span>) },
    { key: 'actual', header: 'Terpakai', sortable: true, align: 'right', width: '150px', sortValue: (b) => b.actual, cell: (b) => formatIDR(b.actual) },
    { key: 'budget', header: 'Batas', sortable: true, align: 'right', width: '150px', sortValue: (b) => b.budget, cell: (b) => formatIDR(b.budget) },
    { key: 'level', header: 'Status', width: '150px', cell: (b) => <StatusBadge tone={budgetColor(b.level)}>{budgetLabel(b.level)}</StatusBadge> }
  ];

  const btn = 'min-h-[44px] rounded-md border border-line bg-surface px-5 font-semibold hover:border-fg';
  const actions = <ChipGroup ariaLabel="Bagian" items={[{ value: 'asset', label: 'Aset tetap' }, { value: 'budget', label: 'Anggaran biaya' }]} value={tab} onChange={setTab} />;
  return (
    <PageContainer title="Aset & Anggaran" subtitle="Aset tetap usaha dan batas biaya bulanan" actions={actions} fit>
      {serverError && <p role="alert" className="mb-2 text-status-error-fg">{serverError}</p>}
      {tab === 'asset' && (
        <div className="flex h-full min-h-0 flex-col gap-3">
          <div className="grid shrink-0 grid-cols-2 gap-4 lg:grid-cols-4">
            <FinancialSummaryCard label="Nilai Buku Aset" value={formatIDR(assets.reduce((s, a) => s + a.bookValue, 0))} thumb="blue" hint="Harga beli dikurangi penyusutan" />
            <FinancialSummaryCard label="Total Harga Beli" value={formatIDR(assets.reduce((s, a) => s + a.cost, 0))} thumb="teal" />
            <FinancialSummaryCard label="Penyusutan Terkumpul" value={formatIDR(assets.reduce((s, a) => s + a.accumulated, 0))} thumb="coral" />
            <FinancialSummaryCard label="Aset Dipakai" value={String(assets.filter((a) => a.status !== 'DISPOSED').length)} thumb="amber" hint={`${assets.length} aset tercatat`} />
          </div>
        <div className="flex min-h-0 flex-1 gap-4">
          <div className="min-w-0 flex-1">
            <DataTable caption="Daftar aset" columns={assetColumns} rows={assets} rowKey={(a) => a.id} pageSize="fit"
              searchText={(a) => a.name} emptyText="Belum ada aset tetap." />
          </div>
          <aside className="flex w-[340px] shrink-0 flex-col gap-3 overflow-y-auto">
            <button type="button" className={`${btn} disabled:opacity-60`} disabled={readOnly} onClick={() => { if (basic) useLicense.getState().openUpgrade(); else setAdding((v) => !v); }}>Tambah aset{basic ? ' · Advance' : ''}</button>
            <button type="button" className={`${btn} disabled:opacity-60`} disabled={readOnly} onClick={runDepreciation}>Hitung penyusutan sampai bulan ini</button>
            {adding && (
              <div className="space-y-3 rounded-xl border border-line bg-surface shadow-card p-4">
                <div>
                  <label htmlFor="as-name" className="mb-1 block text-[15px] font-semibold">Nama aset</label>
                  <input id="as-name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-[44px] w-full rounded-md border border-line px-3" />
                  {errors.name && <p role="alert" className="mt-1 text-[13px] text-status-error-fg">{errors.name}</p>}
                </div>
                <ChipGroup ariaLabel="Jenis aset" items={assetAccounts.map((a) => ({ value: a.id, label: a.name }))} value={assetAcc} onChange={setAssetAcc} />
                {errors.assetAccountId && <p role="alert" className="text-[13px] text-status-error-fg">{errors.assetAccountId}</p>}
                <CurrencyInput label="Harga beli" value={cost} onChange={setCost} error={errors.cost} />
                <CurrencyInput label="Nilai sisa di akhir pemakaian (boleh 0)" value={residual} onChange={setResidual} error={errors.residual} />
                <div>
                  <label htmlFor="as-life" className="mb-1 block text-[15px] font-semibold">Umur pakai (bulan)</label>
                  <input id="as-life" type="number" min={1} value={life} onChange={(e) => setLife(Number(e.target.value))} className="min-h-[44px] w-32 rounded-md border border-line px-3" />
                  {errors.usefulLifeMonths && <p role="alert" className="mt-1 text-[13px] text-status-error-fg">{errors.usefulLifeMonths}</p>}
                </div>
                <button type="button" onClick={addAsset} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">Simpan aset</button>
              </div>
            )}
          </aside>
          {disposing && (
            <Modal open title={`Jual / lepas ${disposing.name}`} size="sm" onClose={() => setDisposing(null)}>
                <div className="space-y-4">
                  <CurrencyInput label="Uang hasil penjualan (isi 0 bila dibuang)" value={proceeds} onChange={setProceeds} />
                  {proceeds > 0 && <ChipGroup ariaLabel="Uang masuk ke" items={fas.map((f) => ({ value: f.id, label: f.name }))} value={faId} onChange={setFaId} />}
                </div>
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" className={btn} onClick={() => setDisposing(null)}>Batal</button>
                  <button type="button" className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary" onClick={dispose}>Simpan</button>
                </div>
            </Modal>
          )}
        </div>
        </div>
      )}

      {tab === 'budget' && (
        <div className="flex h-full min-h-0 flex-col gap-3">
          <div className="grid shrink-0 grid-cols-2 gap-4 lg:grid-cols-4">
            <FinancialSummaryCard label="Total Batas Biaya" value={formatIDR(budgets.reduce((s, b) => s + b.budget, 0))} thumb="blue" />
            <FinancialSummaryCard label="Terpakai" value={formatIDR(budgets.reduce((s, b) => s + b.actual, 0))} thumb="teal" />
            <FinancialSummaryCard label="Sisa" value={formatIDR(budgets.reduce((s, b) => s + b.remaining, 0))} tone="positive" thumb="coral" />
            <FinancialSummaryCard label="Melebihi Batas" value={String(budgets.filter((b) => b.level === 'OVER').length)} tone={budgets.some((b) => b.level === 'OVER') ? 'negative' : 'neutral'} thumb="amber" hint="Jenis biaya" />
          </div>
        <div className="flex min-h-0 flex-1 gap-4">
          <div className="min-w-0 flex-1">
            <DataTable caption="Anggaran bulan ini" columns={budgetColumns} rows={budgets} rowKey={(b) => b.accountId} pageSize="fit"
              searchText={(b) => b.name} emptyText="Belum ada anggaran bulan ini." />
          </div>
          {basic ? (
            <aside className="w-[340px] shrink-0 space-y-3 overflow-y-auto rounded-xl border border-line bg-surface shadow-card p-4">
              <p className="text-[15px] font-semibold">{budgets.length > 0 ? 'Anggaran hanya bisa dibaca di paket Basic' : 'Atur batas biaya bulanan di paket Advance'}</p>
              {budgets.length === 0 && <button type="button" className={btn} onClick={() => useLicense.getState().openUpgrade()}>Atur anggaran · Advance</button>}
            </aside>
          ) : (
            <aside className="w-[340px] shrink-0 space-y-3 overflow-y-auto rounded-xl border border-line bg-surface shadow-card p-4">
              <p className="text-[15px] font-semibold">Batasi biaya bulan ini</p>
              <ChipGroup ariaLabel="Jenis biaya" items={expenseAccounts.map((a) => ({ value: a.id, label: a.name }))} value={budAcc} onChange={setBudAcc} />
              <CurrencyInput label="Batas biaya sebulan" value={budAmount} onChange={setBudAmount} />
              <button type="button" disabled={readOnly} onClick={saveBudget} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Simpan anggaran</button>
            </aside>
          )}
        </div>
        </div>
      )}
    </PageContainer>
  );
}
