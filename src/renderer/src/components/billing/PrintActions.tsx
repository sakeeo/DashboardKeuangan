import { useState } from 'react';
import type { DocKind } from '@main/services/billing/shared';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';

const btn = 'rounded-md border border-line px-3 py-1 text-sm font-semibold hover:border-fg disabled:opacity-50';

export function PrintActions({ kind, id, number }: { kind: DocKind; id: string; number: string }) {
  const [busy, setBusy] = useState(false);
  async function run(mode: 'pdf' | 'print') {
    setBusy(true);
    try {
      const r = await call('billing:print', { kind, id, mode });
      if (r.done) useToast.getState().show(mode === 'pdf' ? 'PDF tersimpan' : 'Dikirim ke printer');
    } catch (e) {
      useToast.getState().show(`Gagal mencetak: ${(e as Error).message}`);
    } finally { setBusy(false); }
  }
  return (
    <>
      <button type="button" disabled={busy} aria-label={`Simpan PDF ${number}`} onClick={() => void run('pdf')} className={btn}>PDF</button>
      <button type="button" disabled={busy} aria-label={`Cetak ${number}`} onClick={() => void run('print')} className={btn}>Cetak</button>
    </>
  );
}
