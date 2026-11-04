import { useState } from 'react';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { useLicense } from '@renderer/stores/license';
import type { AppError } from '@shared/errors';
import type { BrandView } from '@shared/ipc/brands';
import type { LicenseView } from '@shared/license';

function planLabel(v: LicenseView | null): string {
  if (v?.plan === 'basic') return 'Paket Basic';
  if (v?.plan === 'advance') return 'Paket Advance';
  if (v?.readOnly) return 'Masa coba berakhir';
  return `Masa coba, sisa ${v?.trialDaysLeft ?? 0} hari`;
}

export function LicenseCard({ onActivated }: { onActivated?: () => void }) {
  const view = useLicense((s) => s.view);
  const [key, setKey] = useState('');
  const [brands, setBrands] = useState<BrandView[] | null>(null);
  const [brandId, setBrandId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    try {
      const next = await call('license:activate', brandId ? { key, brandId } : { key });
      useLicense.getState().setView(next);
      setKey(''); setBrands(null); setBrandId(null); setError(null);
      useToast.getState().show('Lisensi aktif');
      onActivated?.();
    } catch (e) {
      if ((e as AppError).code === 'LICENSE_BRAND_REQUIRED') { setBrands((await call('brands:list')).filter((b) => !b.missing)); setError(null); return; }
      setError((e as Error).message);
    }
  }

  return (
    <section aria-labelledby="lic-t" className="space-y-3 rounded-xl border border-line bg-surface p-5 shadow-card">
      <h2 id="lic-t" className="text-lg">Lisensi</h2>
      <p className="font-semibold">{planLabel(view)}</p>
      {view?.issuedTo && <p className="text-fg-subtle">Terdaftar atas nama {view.issuedTo}</p>}
      {view?.plan !== 'advance' && (
        <>
          <div>
            <label htmlFor="lic-key" className="mb-1 block text-[15px] font-semibold">Kunci lisensi</label>
            <textarea id="lic-key" rows={3} value={key} onChange={(e) => setKey(e.target.value)} className="w-full rounded-md border border-line bg-surface px-3 py-2" />
          </div>
          {brands && (
            <div className="space-y-2">
              <p className="text-[15px] font-semibold">Pilih usaha aktif</p>
              <p className="text-sm text-fg-subtle">Usaha lain menjadi hanya baca. Pilihan ini tidak bisa diubah sendiri setelah aktivasi.</p>
              <ChipGroup ariaLabel="Usaha aktif" items={brands.map((b) => ({ value: b.id, label: b.name }))} value={brandId} onChange={setBrandId} />
            </div>
          )}
          {error && <p role="alert" className="text-status-error-fg">{error}</p>}
          <button type="button" onClick={() => void activate()} disabled={!key.trim() || (!!brands && !brandId)} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Aktifkan</button>
        </>
      )}
    </section>
  );
}
