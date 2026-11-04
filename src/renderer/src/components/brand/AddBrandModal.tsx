import { useState, type FormEvent } from 'react';
import { Modal } from '@renderer/components/shared/Modal';
import { call } from '@renderer/lib/api';

export function AddBrandModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try { await call('brands:create', { name }); /* aplikasi dimuat ulang oleh main */ }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <Modal open={open} title="Tambah usaha" size="sm" onClose={busy ? () => undefined : onClose}>
      <form onSubmit={submit}>
        <label htmlFor="new-brand" className="mb-2 block text-[15px] font-semibold">Nama usaha</label>
        <input id="new-brand" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Contoh: Kopi Senja"
          className="mb-3 min-h-[44px] w-full rounded-md border border-line px-3 outline-none focus:border-fg" />
        {error && <p role="alert" className="mb-3 text-status-error-fg">{error}</p>}
        {busy && <p role="status" className="mb-3 text-fg-muted">Memuat ulang aplikasi…</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={busy} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg disabled:opacity-40">Batal</button>
          <button type="submit" disabled={!name.trim() || busy} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40">Simpan</button>
        </div>
      </form>
    </Modal>
  );
}
