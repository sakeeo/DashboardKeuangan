import { useState } from 'react';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { call } from '@renderer/lib/api';

/** Kartu Info sistem + tombol reset semua data (cadangan pengaman dibuat otomatis, lalu aplikasi dimulai ulang ke halaman setup). */
export function DataResetCard({ info }: { info: { version: number; tableCount: number } | null }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function reset() {
    if (typed.trim().toUpperCase() !== 'RESET') { setError('Ketik RESET untuk melanjutkan.'); return; }
    try { await call('data:reset'); } catch (e) { setError((e as Error).message); }
  }

  return (
    <section aria-labelledby="sys-t" className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface shadow-card p-5">
      <div>
        <h2 id="sys-t" className="text-lg">Info sistem</h2>
        {info && <p className="text-fg-subtle">Skema versi {info.version}, {info.tableCount} tabel</p>}
      </div>
      <button type="button" onClick={() => { setOpen(true); setTyped(''); setError(null); }}
        className="min-h-[40px] shrink-0 rounded-md border border-status-error/50 px-4 text-sm font-semibold text-status-error-fg hover:bg-status-error/10">Reset data…</button>
      <ConfirmDialog open={open} title="Hapus semua data?" confirmLabel="Ya, hapus semua data" onConfirm={reset} onCancel={() => setOpen(false)}
        message="Semua catatan, tagihan, aset, dan pengaturan akan dihapus. Cadangan pengaman dibuat otomatis lebih dulu, lalu aplikasi dimulai ulang ke halaman setup.">
        <label htmlFor="reset-confirm" className="mb-2 block text-[15px] font-semibold">Ketik RESET untuk konfirmasi</label>
        <input id="reset-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} className="min-h-[44px] w-full rounded-md border border-line px-3" />
        {error && <p role="alert" className="mt-2 text-sm text-status-error-fg">{error}</p>}
      </ConfirmDialog>
    </section>
  );
}
