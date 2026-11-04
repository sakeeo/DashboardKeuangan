import { useEffect, useMemo, useState } from 'react';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { CurrencyInput } from '@renderer/components/shared/CurrencyInput';
import { APP_NAME, CREDIT, TAGLINE } from '@shared/brand';
import { BrandLogo } from '@renderer/components/brand/BrandLogo';
import { call } from '@renderer/lib/api';
import { computeOpening } from '@renderer/lib/onboarding';
import { todayLocal } from '@renderer/lib/today';
import { DEFAULT_BRAND_NAME } from '@shared/ipc/brands';
import { formatIDR } from '@shared/money';

type BizType = 'RETAIL' | 'SERVICE' | 'F&B' | 'OTHER';
interface Place { key: string; name: string; kind: 'CASH' | 'BANK' | 'EWALLET'; code: string }

const BIZ_TYPES: { value: BizType; label: string }[] = [
  { value: 'RETAIL', label: 'Toko / dagang' }, { value: 'SERVICE', label: 'Jasa' },
  { value: 'F&B', label: 'Makanan & minuman' }, { value: 'OTHER', label: 'Lainnya' }
];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function OnboardingPage({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  useEffect(() => {
    void call('brands:list').then((r) => {
      const a = Array.isArray(r) ? r.find((b) => b.active) : undefined;
      if (a && a.name !== DEFAULT_BRAND_NAME) setName((cur) => cur || a.name);
    }).catch(() => undefined);
  }, []);
  const [type, setType] = useState<BizType>('RETAIL');
  const [fyStart, setFyStart] = useState(1);
  const [kasToko, setKasToko] = useState(true);
  const [kasKecil, setKasKecil] = useState(false);
  const [useBank, setUseBank] = useState(false);
  const [bankName, setBankName] = useState('');
  const [useWallet, setUseWallet] = useState(false);
  const [walletName, setWalletName] = useState('');
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [debt, setDebt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  async function useSample() {
    setLoadingSample(true); setError(null);
    try { await call('business:loadSampleData'); onDone(); }
    catch (e) { setError((e as Error).message); setLoadingSample(false); }
  }

  const places = useMemo<Place[]>(() => {
    const p: Place[] = [];
    if (kasToko) p.push({ key: 'kasToko', name: 'Kas di toko', kind: 'CASH', code: '1102' });
    if (kasKecil) p.push({ key: 'kasKecil', name: 'Kas kecil', kind: 'CASH', code: '1101' });
    if (useBank) p.push({ key: 'bank', name: bankName.trim() || 'Rekening bank', kind: 'BANK', code: '1201' });
    if (useWallet) p.push({ key: 'wallet', name: walletName.trim() || 'Dompet digital', kind: 'EWALLET', code: '1203' });
    return p;
  }, [kasToko, kasKecil, useBank, bankName, useWallet, walletName]);

  const draft = {
    assets: places.map((p) => ({ accountId: p.key, amount: amounts[p.key] ?? 0 })).filter((a) => a.amount > 0),
    liabilities: debt > 0 ? [{ accountId: 'debt', amount: debt }] : []
  };
  const calc = computeOpening(draft);
  const canSave = calc.ok || (calc.assetTotal === 0 && calc.liabilityTotal === 0);

  async function save() {
    setSaving(true); setError(null);
    try {
      await call('business:setup', { name: name.trim(), businessType: type, fiscalYearStart: fyStart });
      const accounts = await call('coa:getAccounts');
      const idByCode = new Map(accounts.map((a) => [a.code, a.id]));
      const created: Record<string, string> = {};
      for (const p of places) {
        const fa = await call('financialAccount:create', { name: p.name, kind: p.kind, existingAccountCode: p.code });
        created[p.key] = fa.accountId;
      }
      if (calc.assetTotal > 0) {
        await call('openingBalance:post', {
          date: todayLocal(),
          assets: places.filter((p) => (amounts[p.key] ?? 0) > 0).map((p) => ({ accountId: created[p.key], amount: amounts[p.key] })),
          liabilities: debt > 0 ? [{ accountId: idByCode.get('2101')!, amount: debt }] : [],
          equity: [{ accountId: idByCode.get('3101')!, amount: calc.equity }]
        });
      }
      await call('business:completeSetup');
      setStep(4);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const btn = 'min-h-[48px] rounded-md px-6 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-40';
  const check = 'flex min-h-[44px] items-center gap-3 text-[15px]';

  return (
    <main className="mx-auto flex min-h-screen max-w-[640px] flex-col justify-center p-8">
      <div className="mb-6 flex items-center gap-3"><BrandLogo size={48} className="shrink-0" /><div><b className="font-headline text-2xl">{APP_NAME}</b><p className="text-sm text-fg-muted">{TAGLINE}</p></div></div>
      <p className="mb-2 text-sm text-fg-muted">Langkah {Math.min(step, 3)} dari 3</p>

      {step === 1 && (
        <section>
          <h1 className="mb-6 text-[28px]">Selamat datang! Ceritakan sedikit tentang usaha Anda</h1>
          <label htmlFor="biz-name" className="mb-2 block text-[15px] font-semibold">Nama usaha</label>
          <input id="biz-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Toko Berkah"
            className="mb-5 min-h-[48px] w-full rounded-md border border-line px-3.5 text-base outline-none focus:border-fg" />
          <div className="mb-5"><ChipGroup ariaLabel="Jenis usaha" items={BIZ_TYPES} value={type} onChange={setType} /></div>
          <label htmlFor="fy-start" className="mb-2 block text-[15px] font-semibold">Tahun pembukuan dimulai bulan</label>
          <select id="fy-start" value={fyStart} onChange={(e) => setFyStart(Number(e.target.value))}
            className="mb-8 min-h-[48px] w-full rounded-md border border-line px-3.5 text-base">
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={`${btn} bg-primary text-on-primary`} disabled={!name.trim()} onClick={() => setStep(2)}>Lanjut</button>
            <button type="button" className={`${btn} border border-line bg-surface hover:border-fg`} disabled={loadingSample} onClick={useSample}>{loadingSample ? 'Menyiapkan data…' : 'Gunakan sample data'}</button>
          </div>
          <p className="mt-3 text-sm text-fg-muted">Sample data mengisi aplikasi dengan usaha contoh lengkap (transaksi 6 bulan, tagihan, aset, anggaran) untuk mencoba atau presentasi. Data dapat dihapus lewat Pengaturan → Reset data.</p>
          {error && <p role="alert" className="mt-3 text-status-error-fg">{error}</p>}
        </section>
      )}

      {step === 2 && (
        <section>
          <h1 className="mb-2 text-[28px]">Di mana uang usaha Anda disimpan?</h1>
          <p className="mb-6 text-fg-subtle">Centang semua yang dipakai. Rekening lain bisa ditambah nanti.</p>
          <label className={check}><input type="checkbox" checked={kasToko} onChange={(e) => setKasToko(e.target.checked)} /> Kas di toko</label>
          <label className={check}><input type="checkbox" checked={kasKecil} onChange={(e) => setKasKecil(e.target.checked)} /> Kas kecil</label>
          <label className={check}><input type="checkbox" checked={useBank} onChange={(e) => setUseBank(e.target.checked)} /> Rekening bank</label>
          {useBank && <input aria-label="Nama rekening bank" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Contoh: BCA"
            className="mb-2 ml-8 min-h-[44px] w-64 rounded-md border border-line px-3" />}
          <label className={check}><input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} /> Dompet digital</label>
          {useWallet && <input aria-label="Nama dompet digital" value={walletName} onChange={(e) => setWalletName(e.target.value)} placeholder="Contoh: GoPay"
            className="mb-2 ml-8 min-h-[44px] w-64 rounded-md border border-line px-3" />}
          <div className="mt-8 flex gap-3">
            <button type="button" className={`${btn} border border-line`} onClick={() => setStep(1)}>Kembali</button>
            <button type="button" className={`${btn} bg-primary text-on-primary`} disabled={places.length === 0} onClick={() => setStep(3)}>Lanjut</button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section>
          <h1 className="mb-2 text-[28px]">Berapa uang Anda sekarang?</h1>
          <p className="mb-6 text-fg-subtle">Isi jumlah uang di tiap tempat. Kosongkan bila belum ada.</p>
          <div className="space-y-5">
            {places.map((p) => (
              <CurrencyInput key={p.key} label={`Uang di ${p.name}`} value={amounts[p.key] ?? 0}
                onChange={(v) => setAmounts((a) => ({ ...a, [p.key]: v }))} />
            ))}
            <CurrencyInput label="Utang ke pemasok (kosongkan jika tidak ada)" value={debt} onChange={setDebt} />
          </div>
          <div className="mt-6 rounded-md bg-surface-2 p-4 text-[15px]" role="status">
            Modal awal Anda otomatis dihitung dari uang dikurangi utang:{' '}
            <b className="font-mono">{formatIDR(calc.equity > 0 ? calc.equity : 0)}</b>
            {!canSave && <p className="mt-1 text-status-error-fg">Utang tidak boleh lebih besar dari uang yang Anda punya.</p>}
          </div>
          {error && <p role="alert" className="mt-4 text-status-error-fg">{error}</p>}
          <div className="mt-8 flex gap-3">
            <button type="button" className={`${btn} border border-line`} onClick={() => setStep(2)}>Kembali</button>
            <button type="button" className={`${btn} bg-primary text-on-primary`} disabled={!canSave || saving} onClick={save}>Simpan & Mulai</button>
          </div>
        </section>
      )}

      {step === 4 && (
        <section>
          <h1 className="mb-3 text-[28px]">Usaha Anda siap dipakai</h1>
          <p className="mb-8 text-fg-subtle">Mulai dengan mencatat uang masuk atau uang keluar pertama Anda.</p>
          <button type="button" className={`${btn} bg-primary text-on-primary`} onClick={onDone}>Mulai pakai</button>
        </section>
      )}
      <p className="mt-8 text-xs text-fg-muted">{CREDIT}</p>
    </main>
  );
}
