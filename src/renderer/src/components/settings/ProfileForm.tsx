import { useState } from 'react';
import type { BusinessProfile } from '@main/services/business.service';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';

type BizType = 'RETAIL' | 'SERVICE' | 'F&B' | 'OTHER';
const BIZ: { value: BizType; label: string }[] = [
  { value: 'RETAIL', label: 'Toko / dagang' }, { value: 'SERVICE', label: 'Jasa' }, { value: 'F&B', label: 'Makanan & minuman' }, { value: 'OTHER', label: 'Lainnya' }
];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const input = 'min-h-[44px] w-full rounded-md border border-line bg-surface px-3 outline-none focus:border-fg';

export function ProfileForm({ profile, onSaved }: { profile: BusinessProfile; onSaved: () => void }) {
  const [name, setName] = useState(profile.name);
  const [type, setType] = useState<BizType>(profile.businessType as BizType);
  const [address, setAddress] = useState(profile.address ?? '');
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [email, setEmail] = useState(profile.email ?? '');
  const [errors, setErrors] = useState<{ name?: string; email?: string; server?: string }>({});
  const [saving, setSaving] = useState(false);

  async function save() {
    const e: typeof errors = {};
    if (!name.trim()) e.name = 'Isi nama usaha.';
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) e.email = 'Email tidak valid.';
    setErrors(e);
    if (e.name || e.email) return;
    setSaving(true);
    try {
      const nul = (v: string) => (v.trim() ? v.trim() : null);
      await call('business:updateProfile', { name: name.trim(), businessType: type, address: nul(address), phone: nul(phone), email: nul(email) });
      useToast.getState().show('Profil usaha disimpan');
      onSaved();
    } catch (err) { setErrors({ server: (err as Error).message }); }
    finally { setSaving(false); }
  }

  const label = 'mb-1 block text-[15px] font-semibold';
  return (
    <div className="space-y-3">
      <div><label htmlFor="pf-name" className={label}>Nama usaha</label><input id="pf-name" value={name} onChange={(ev) => setName(ev.target.value)} className={input} />
        {errors.name && <p role="alert" className="mt-1 text-sm text-status-error-fg">{errors.name}</p>}</div>
      <ChipGroup ariaLabel="Jenis usaha" items={BIZ} value={type} onChange={setType} />
      <div><label htmlFor="pf-addr" className={label}>Alamat</label><input id="pf-addr" value={address} onChange={(ev) => setAddress(ev.target.value)} className={input} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label htmlFor="pf-phone" className={label}>Telepon</label><input id="pf-phone" value={phone} onChange={(ev) => setPhone(ev.target.value)} className={input} /></div>
        <div><label htmlFor="pf-mail" className={label}>Email</label><input id="pf-mail" value={email} onChange={(ev) => setEmail(ev.target.value)} className={input} />
          {errors.email && <p role="alert" className="mt-1 text-sm text-status-error-fg">{errors.email}</p>}</div>
      </div>
      <p className="text-sm text-fg-muted">Tahun buku dimulai bulan {MONTHS[profile.fiscalYearStart - 1]}</p>
      {errors.server && <p role="alert" className="text-status-error-fg">{errors.server}</p>}
      <button type="button" onClick={save} disabled={saving} className="min-h-[44px] rounded-md bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40">Simpan</button>
    </div>
  );
}
