import { useState } from 'react';
import { resizeToDataUrl } from '@renderer/lib/logo';

const MAX_FILE = 5 * 1024 * 1024;

interface Props { logo: string | null; resize?: (f: File) => Promise<string>; onChange: (dataUrl: string | null) => void }

export function LogoUploader({ logo, resize = resizeToDataUrl, onChange }: Props) {
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE) { setError('Berkas terlalu besar (maks 5 MB).'); return; }
    try { setError(null); onChange(await resize(file)); }
    catch { setError('Gambar tidak dapat dibaca. Pakai berkas PNG atau JPEG.'); }
  }

  return (
    <div>
      <span className="mb-2 block text-[15px] font-semibold">Logo usaha</span>
      <div className="flex items-center gap-4">
        <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-surface-2">
          {logo ? <img src={logo} alt="Pratinjau logo" className="h-full w-full object-contain" /> : <span className="text-xs text-fg-muted">Belum ada</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-md border border-line bg-surface px-4 text-sm font-semibold hover:border-fg">
            Pilih logo
            <input type="file" accept="image/png,image/jpeg" aria-label="Pilih logo" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {logo && <button type="button" onClick={() => onChange(null)} className="min-h-[44px] rounded-md border border-line px-4 text-sm font-semibold hover:border-fg">Hapus logo</button>}
        </div>
      </div>
      <p className="mt-2 text-xs text-fg-muted">PNG atau JPEG. Gambar dikecilkan otomatis.</p>
      {error && <p role="alert" className="mt-1 text-sm text-status-error-fg">{error}</p>}
    </div>
  );
}
