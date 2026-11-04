import { useCallback, useEffect, useState } from 'react';
import type { BackupRow } from '@main/services/backup.service';
import { PageContainer } from '@renderer/components/layout/PageContainer';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { StatusBadge } from '@renderer/components/shared/StatusBadge';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { backupStatus } from '@renderer/lib/backup-copy';

const parseUtc = (s: string) => new Date(`${s.replace(' ', 'T')}Z`);

export function BackupPage() {
  const [rows, setRows] = useState<BackupRow[]>([]);
  const [auto, setAuto] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<'file' | 'latest' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    void call('backup:list').then(setRows);
    void call('backup:getSettings').then((s) => setAuto(s.autoEnabled));
  }, []);
  useEffect(load, [load]);

  const last = rows.find((r) => r.status === 'SUCCESS');
  const status = backupStatus(last ? parseUtc(last.createdAt) : null, new Date());

  async function backupNow() {
    setBusy(true); setError(null);
    try { await call('backup:create'); load(); useToast.getState().show('Data berhasil dicadangkan'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function toggleAuto(v: boolean) { setAuto(v); await call('backup:setSettings', { autoEnabled: v }); }
  async function restore() {
    const mode = confirm; setConfirm(null); setError(null);
    try { await call(mode === 'latest' ? 'backup:restoreLatest' : 'backup:restore', mode === 'latest' ? undefined : {}); }
    catch (e) { setError((e as Error).message); }
  }

  const tone = status.tone === 'ok' ? 'bg-status-success/15 text-status-success-fg' : status.tone === 'warn' ? 'bg-status-warning/15 text-status-warning-fg' : 'bg-surface-2 text-fg-subtle';
  const btn = 'min-h-[44px] rounded-md border border-line bg-surface px-5 font-semibold hover:border-fg disabled:opacity-40';
  return (
    <PageContainer title="Cadangan Data" subtitle="Simpan salinan data agar aman dari kerusakan komputer">
      <div role="status" className={`mb-6 rounded-md p-5 text-[15px] font-semibold ${tone}`}>{status.tone === 'ok' ? '✓ ' : status.tone === 'warn' ? '⚠ ' : ''}{status.text}</div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button type="button" className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40" disabled={busy} onClick={backupNow}>Cadangkan sekarang</button>
        <button type="button" className={btn} onClick={() => setConfirm('file')}>Pulihkan dari berkas…</button>
        <button type="button" className={btn} onClick={() => setConfirm('latest')}>Pulihkan dari cadangan terbaru yang sehat</button>
      </div>
      <label className="mb-6 flex min-h-[44px] items-center gap-3 text-[15px]">
        <input type="checkbox" checked={auto} onChange={(e) => void toggleAuto(e.target.checked)} /> Cadangkan otomatis setiap hari (saat aplikasi ditutup)
      </label>
      {error && <p role="alert" className="mb-4 text-status-error-fg">{error}</p>}
      <section className="rounded-xl border border-line bg-surface shadow-card p-6" aria-label="Riwayat cadangan">
        {rows.length === 0 && <p className="py-4 text-center text-fg-muted">Belum ada cadangan.</p>}
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-4 border-t border-divider py-3 first:border-t-0">
            <div className="min-w-0 flex-1"><b className="block truncate text-[14px]">{r.filePath.split(/[\\/]/).pop()}</b><small className="text-[13px] text-fg-muted">{parseUtc(r.createdAt).toLocaleString('id-ID')} · {Math.round(r.fileSize / 1024)} KB</small></div>
            <span className="text-sm text-fg-subtle">{r.type === 'MANUAL' ? 'Manual' : 'Otomatis'}</span>
            <StatusBadge tone={r.status === 'SUCCESS' ? 'success' : 'error'}>{r.status === 'SUCCESS' ? 'Berhasil' : 'Gagal'}</StatusBadge>
          </div>
        ))}
      </section>
      <ConfirmDialog open={confirm !== null} title="Pulihkan data dari cadangan?" confirmLabel="Ya, pulihkan" onConfirm={restore} onCancel={() => setConfirm(null)}
        message="Data saat ini akan diganti. Salinan pengaman dibuat otomatis sebelumnya. Aplikasi akan dimulai ulang." />
    </PageContainer>
  );
}
