import { useEffect, useState } from 'react';
import type { AccountRow } from '@main/services/accounting/account.service';
import type { AssetRow } from '@main/services/asset.service';
import type { BudgetRow } from '@main/services/budget.service';
import type { FinancialAccountRow } from '@main/services/financial-account.service';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { CurrencyInput } from '@renderer/components/shared/CurrencyInput';
import { StatusBadge } from '@renderer/components/shared/StatusBadge';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { validateAsset } from '@renderer/lib/asset-form';
import { budgetColor, budgetLabel } from '@renderer/lib/budget';
import { todayLocal } from '@renderer/lib/today';
import { useDataVersion } from '@renderer/stores/data';
import { formatIDR } from '@shared/money';

const STATUS: Record<AssetRow['status'], { label: string; tone: 'success' | 'warning' | 'info' }> = {
  ACTIVE: { label: 'Dipakai', tone: 'success' }, FULLY_DEPRECIATED: { label: 'Nilai buku habis', tone: 'info' }, DISPOSED: { label: 'Sudah dijual', tone: 'warning' }
};
const BAR: Record<'success' | 'warning' | 'error', string> = { success: 'bg-sage', warning: 'bg-status-warning', error: 'bg-status-error' };

export function AssetsPage() {
  const version = useDataVersion((s) => s.version);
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

  const btn = 'min-h-[44px] rounded-md border border-slate-border bg-surface px-5 font-semibold hover:border-navy';
  return (
    <PageContainer title="Aset & Anggaran">
      <div className="mb-5"><ChipGroup ariaLabel="Bagian" items={[{ value: 'asset', label: 'Aset tetap' }, { value: 'budget', label: 'Anggaran biaya' }]} value={tab} onChange={setTab} /></div>
      {serverError && <p role="alert" className="mb-4 text-status-error">{serverError}</p>}

      {tab === 'asset' && (
        <>
          <div className="mb-5 flex flex-wrap gap-3">
            <button type="button" className={btn} onClick={() => setAdding((v) => !v)}>Tambah aset</button>
            <button type="button" className={btn} onClick={runDepreciation}>Hitung penyusutan sampai bulan ini</button>
          </div>
          {adding && (
            <div className="mb-6 space-y-4 rounded-lg border border-slate-border bg-surface p-5">
              <div>
                <label htmlFor="as-name" className="mb-2 block text-[15px] font-semibold">Nama aset</label>
                <input id="as-name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-[44px] w-72 rounded-md border border-slate-border px-3" />
                {errors.name && <p role="alert" className="mt-1 text-[13px] text-status-error">{errors.name}</p>}
              </div>
              <ChipGroup ariaLabel="Jenis aset" items={assetAccounts.map((a) => ({ value: a.id, label: a.name }))} value={assetAcc} onChange={setAssetAcc} />
              {errors.assetAccountId && <p role="alert" className="text-[13px] text-status-error">{errors.assetAccountId}</p>}
              <CurrencyInput label="Harga beli" value={cost} onChange={setCost} error={errors.cost} />
              <CurrencyInput label="Nilai sisa di akhir pemakaian (boleh 0)" value={residual} onChange={setResidual} error={errors.residual} />
              <div>
                <label htmlFor="as-life" className="mb-2 block text-[15px] font-semibold">Umur pakai (bulan)</label>
                <input id="as-life" type="number" min={1} value={life} onChange={(e) => setLife(Number(e.target.value))} className="min-h-[44px] w-32 rounded-md border border-slate-border px-3" />
                {errors.usefulLifeMonths && <p role="alert" className="mt-1 text-[13px] text-status-error">{errors.usefulLifeMonths}</p>}
              </div>
              <button type="button" onClick={addAsset} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white hover:bg-navy-hover">Simpan aset</button>
            </div>
          )}
          <section className="rounded-lg border border-slate-border bg-surface p-6" aria-label="Daftar aset">
            {assets.length === 0 && <p className="py-6 text-center text-slate-secondary">Belum ada aset tetap.</p>}
            {assets.map((a) => (
              <div key={a.id} className="flex items-center gap-4 border-t border-slate-divider py-3.5 first:border-t-0">
                <div className="min-w-0 flex-1"><b className="block text-[15px]">{a.name}</b><small className="text-[13px] text-slate-secondary">Harga beli {formatIDR(a.cost)} · umur {a.usefulLifeMonths} bulan</small></div>
                <StatusBadge tone={STATUS[a.status].tone}>{STATUS[a.status].label}</StatusBadge>
                <span className="font-mono text-[15px]">Nilai buku {formatIDR(a.bookValue)}</span>
                {a.status !== 'DISPOSED' && <button type="button" className="min-h-[40px] text-sm font-semibold underline" onClick={() => setDisposing(a)}>Jual / lepas aset</button>}
              </div>
            ))}
          </section>
          {disposing && (
            <div className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4">
              <div role="dialog" aria-modal="true" aria-labelledby="dp-title" className="w-full max-w-[480px] rounded-lg bg-surface p-7 shadow-lg">
                <h2 id="dp-title" className="mb-4 text-[22px]">Jual / lepas {disposing.name}</h2>
                <div className="space-y-4">
                  <CurrencyInput label="Uang hasil penjualan (isi 0 bila dibuang)" value={proceeds} onChange={setProceeds} />
                  {proceeds > 0 && <ChipGroup ariaLabel="Uang masuk ke" items={fas.map((f) => ({ value: f.id, label: f.name }))} value={faId} onChange={setFaId} />}
                </div>
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" className={btn} onClick={() => setDisposing(null)}>Batal</button>
                  <button type="button" className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white" onClick={dispose}>Simpan</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'budget' && (
        <>
          <div className="mb-6 space-y-4 rounded-lg border border-slate-border bg-surface p-5">
            <p className="text-[15px] font-semibold">Batasi biaya bulan ini</p>
            <ChipGroup ariaLabel="Jenis biaya" items={expenseAccounts.map((a) => ({ value: a.id, label: a.name }))} value={budAcc} onChange={setBudAcc} />
            <CurrencyInput label="Batas biaya sebulan" value={budAmount} onChange={setBudAmount} />
            <button type="button" onClick={saveBudget} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white hover:bg-navy-hover">Simpan anggaran</button>
          </div>
          <section className="rounded-lg border border-slate-border bg-surface p-6" aria-label="Anggaran bulan ini">
            {budgets.length === 0 && <p className="py-6 text-center text-slate-secondary">Belum ada anggaran bulan ini.</p>}
            {budgets.map((b) => {
              const color = budgetColor(b.level);
              return (
                <div key={b.accountId} className="border-t border-slate-divider py-4 first:border-t-0">
                  <div className="mb-1.5 flex items-center justify-between"><b className="text-[15px]">{b.name}</b><StatusBadge tone={color}>{budgetLabel(b.level)}</StatusBadge></div>
                  <div className="h-2 overflow-hidden rounded bg-slate-divider"><div className={`h-full ${BAR[color]}`} style={{ width: `${Math.min(100, b.percent)}%` }} /></div>
                  <div className="mt-1 flex justify-between text-[13px] text-slate-secondary"><span>Terpakai {formatIDR(b.actual)}</span><span>Batas {formatIDR(b.budget)} ({b.percent}%)</span></div>
                </div>
              );
            })}
          </section>
        </>
      )}
    </PageContainer>
  );
}
