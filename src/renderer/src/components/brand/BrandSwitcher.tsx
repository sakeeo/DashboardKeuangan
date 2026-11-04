import { useCallback, useEffect, useState } from 'react';
import { AddBrandModal } from '@renderer/components/brand/AddBrandModal';
import { ConfirmDialog } from '@renderer/components/shared/ConfirmDialog';
import { Modal } from '@renderer/components/shared/Modal';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';
import { useIsBasic, useLicense, useReadOnly } from '@renderer/stores/license';
import { useNav } from '@renderer/stores/nav';
import type { BrandView } from '@shared/ipc/brands';

export function BrandSwitcher({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const version = useDataVersion((s) => s.version);
  const setPage = useNav((s) => s.setPage);
  const basic = useIsBasic();
  const readOnly = useReadOnly();
  const [brands, setBrands] = useState<BrandView[]>([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState<BrandView | null>(null);

  const load = useCallback(() => {
    void call('brands:list').then((r) => setBrands(Array.isArray(r) ? r : [])).catch(() => setBrands([]));
  }, []);
  useEffect(load, [load, version]);

  const active = brands.find((b) => b.active);
  if (!active) return null;

  async function confirmSwitch() {
    if (!pending) return;
    try { await call('brands:switch', { id: pending.id }); /* aplikasi dimuat ulang oleh main */ }
    catch (e) { useToast.getState().show(`Gagal pindah usaha: ${(e as Error).message}`); setPending(null); }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Usaha aktif: ${active.name}. Ganti usaha`} title={`${active.name} (ganti usaha)`}
        className={`flex min-h-[44px] w-full items-center rounded-md text-left hover:text-side-on ${collapsed ? 'justify-center' : 'gap-3'}`}>
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-side-tile text-[17px] font-bold text-side-on">{active.name.trim().charAt(0).toUpperCase()}</span>
        {!collapsed && <span className="truncate text-[15px] font-semibold text-side-on">{active.name}</span>}
      </button>

      <Modal open={open} title="Pilih usaha" size="sm" onClose={() => setOpen(false)}>
        <ul className="space-y-2">
          {brands.map((b) => (
            <li key={b.id}>
              <button type="button" disabled={b.active || b.missing} aria-label={`${b.name}${b.active ? ' (aktif)' : ''}${b.missing ? ' (berkas tidak ditemukan)' : ''}`} aria-current={b.active ? 'true' : undefined}
                onClick={() => { setOpen(false); setPending(b); }}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-md border border-line px-3.5 text-left font-semibold hover:border-fg disabled:opacity-60 disabled:hover:border-line">
                <span className="truncate">{b.name}</span>
                {b.active && <span className="text-sm font-normal text-fg-muted">Aktif</span>}
                {b.missing && <span className="text-sm font-normal text-status-error-fg">Berkas tidak ditemukan</span>}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between gap-3">
          <button type="button" onClick={() => { setOpen(false); setPage('settings'); onNavigate?.(); }} className="min-h-[44px] rounded-md border border-line px-4 font-semibold hover:border-fg">Kelola usaha</button>
          <button type="button" disabled={readOnly} onClick={() => { setOpen(false); if (basic) useLicense.getState().openUpgrade(); else setAdding(true); }} className="min-h-[44px] rounded-md bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60">Tambah usaha{basic ? ' · Advance' : ''}</button>
        </div>
      </Modal>

      <ConfirmDialog open={!!pending} title={`Pindah ke ${pending?.name ?? ''}?`} message="Aplikasi dimuat ulang." confirmLabel="Pindah" onConfirm={() => void confirmSwitch()} onCancel={() => setPending(null)} />
      <AddBrandModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
