import { useState } from 'react';
import type { DocKind } from '@main/services/billing/shared';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';

const btn = 'rounded-md border border-line px-3 py-1 text-sm font-semibold hover:border-fg disabled:opacity-50';

/** Simpan invoice atau tagihan pemasok sebagai PDF. */
export function PrintActions({ kind, id, number }: { kind: DocKind; id: string; number: string }) {
  const [busy, setBusy] = useState(false);
  async function savePdf() {
    setBusy(true);
    try {
      const r = await call('billing:pdf', { kind, id });
      if (r.done) useToast.getState().show('PDF tersimpan');
    } catch (e) {
      useToast.getState().show(`Gagal menyimpan PDF: ${(e as Error).message}`);
    } finally { setBusy(false); }
  }
  return <button type="button" disabled={busy} aria-label={`Simpan PDF ${number}`} onClick={() => void savePdf()} className={btn}>PDF</button>;
}
