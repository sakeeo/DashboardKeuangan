import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@renderer/components/shared/Modal';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';
import type { BrandView } from '@shared/ipc/brands';

const btn = 'rounded-md border border-line px-3 py-1 text-sm font-semibold hover:border-fg disabled:opacity-40 disabled:hover:border-line';

export function BrandManager() {
  const version = useDataVersion((s) => s.version);
  const [brands, setBrands] = useState<BrandView[]>([]);
  const [renaming, setRenaming] = useState<BrandView | null>(null);
  const [deleting, setDeleting] = useState<BrandView | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    void call('brands:list').then((r) => setBrands(Array.isArray(r) ? r : [])).catch(() => setBrands([]));
  }, []);
  useEffect(load, [load, version]);

  if (brands.length === 0) return null;

  function close() { setRenaming(null); setDeleting(null); setText(''); setError(null); }

  async function rename(e: FormEvent) {
    e.preventDefault();
    if (!renaming) return;
    try {
      await call('brands:rename', { id: renaming.id, name: text });
      useDataVersion.getState().bump(); useToast.getState().show('Nama usaha diganti'); close(); load();
    } catch (err) { setError((err as Error).message); }
  }

  async function remove() {
    if (!deleting) return;
    try {
      await call('brands:delete', { id: deleting.id, confirmName: text });
      useToast.getState().show('Usaha dihapus'); close(); load();
    } catch (err) { setError((err as Error).message); }
  }

  return (
    <section aria-labelledby="brand-t" className="rounded-xl border border-line bg-surface shadow-card p-5">
      <h2 id="brand-t" className="mb-3 text-lg">Kelola Usaha</h2>
      <ul className="divide-y divide-line">
        {brands.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <b className="block truncate">{b.name}</b>
              <span className="text-sm text-fg-muted">{b.active ? 'Sedang dipakai' : b.missing ? 'Berkas tidak ditemukan' : 'Tersimpan'}</span>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" aria-label={`Ganti nama ${b.name}`} onClick={() => { setRenaming(b); setText(b.name); setError(null); }} className={btn}>Ganti nama</button>
              <button type="button" aria-label={`Hapus ${b.name}`} disabled={b.active} onClick={() => { setDeleting(b); setText(''); setError(null); }} className={btn}>Hapus</button>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={!!renaming} title="Ganti nama usaha" size="sm" onClose={close}>
        <form onSubmit={(e) => void rename(e)}>
          <label htmlFor="rename-brand" className="mb-2 block text-[15px] font-semibold">Nama usaha</label>
          <input id="rename-brand" autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={80}
            className="mb-3 min-h-[44px] w-full rounded-md border border-line px-3 outline-none focus:border-fg" />
          {error && <p role="alert" className="mb-3 text-status-error-fg">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={close} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg">Batal</button>
            <button type="submit" disabled={!text.trim()} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40">Simpan</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!deleting} title={`Hapus ${deleting?.name ?? ''}?`} size="sm" onClose={close}>
        <p className="mb-3 text-[15px] text-fg-subtle">Semua data usaha ini (transaksi, tagihan, cadangan) dihapus permanen dan tidak bisa dikembalikan.</p>
        <label htmlFor="del-brand" className="mb-2 block text-[15px] font-semibold">Ketik nama usaha untuk menghapus</label>
        <input id="del-brand" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off"
          className="mb-3 min-h-[44px] w-full rounded-md border border-line px-3 outline-none focus:border-fg" />
        {error && <p role="alert" className="mb-3 text-status-error-fg">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={close} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg">Batal</button>
          <button type="button" disabled={text.trim().toLowerCase() !== (deleting?.name ?? '').toLowerCase()} onClick={() => void remove()}
            className="min-h-[44px] rounded-md bg-status-error px-5 font-semibold text-on-primary disabled:opacity-40">Hapus permanen</button>
        </div>
      </Modal>
    </section>
  );
}
