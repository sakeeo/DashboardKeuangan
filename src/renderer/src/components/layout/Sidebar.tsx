import { useEffect, useState } from 'react';
import { ArrowLeftRight, BarChart3, FileText, HardDrive, Home, Lock, Package, Settings, Wallet, DollarSign, type LucideIcon } from 'lucide-react';
import { call } from '@renderer/lib/api';
import { backupStatus } from '@renderer/lib/backup-copy';
import { useLock } from '@renderer/stores/lock';
import { NAV_ITEMS, useNav, type PageId } from '@renderer/stores/nav';

const ICONS: Record<PageId, LucideIcon> = {
  dashboard: Home, transactions: ArrowLeftRight, bills: FileText, cash: Wallet,
  assets: Package, reports: BarChart3, backup: HardDrive, settings: Settings
};

export function Sidebar() {
  const { page, setPage } = useNav();
  const [status, setStatus] = useState(backupStatus(null, new Date()));
  const [lockEnabled, setLockEnabled] = useState(false);

  useEffect(() => {
    void call('backup:list').then((rows) => {
      const last = Array.isArray(rows) ? rows.find((r) => r.status === 'SUCCESS') : undefined;
      setStatus(backupStatus(last ? new Date(`${last.createdAt.replace(' ', 'T')}Z`) : null, new Date()));
    }).catch(() => undefined);
    void call('auth:status').then((s) => setLockEnabled(!!s?.enabled)).catch(() => undefined);
  }, [page]);

  return (
    <aside className="flex w-[248px] shrink-0 flex-col border-r border-slate-border bg-surface">
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <div className="grid h-10 w-10 place-items-center rounded-md bg-navy text-white" aria-hidden="true">
          <DollarSign size={22} />
        </div>
        <div>
          <b className="block font-headline text-base leading-tight">UMKM Finance</b>
          <small className="text-xs text-slate-secondary">Berjalan tanpa internet</small>
        </div>
      </div>
      <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-3 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item.id];
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`mb-1 flex min-h-[46px] w-full items-center gap-3 rounded-md px-3.5 text-left text-[15px] font-medium transition-colors ${
                active ? 'bg-navy text-white' : 'text-slate-subtle hover:bg-background hover:text-navy'
              }`}
            >
              <Icon size={20} aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </nav>
      <div className={`m-3 rounded-md p-3 text-[13px] ${status.tone === 'warn' ? 'bg-status-warning/15 text-[#B45309]' : status.tone === 'ok' ? 'bg-sage/10 text-slate-subtle' : 'bg-background text-slate-subtle'}`} role="status">
        <b className="block text-navy">{status.tone === 'warn' ? 'Perlu dicadangkan' : status.tone === 'ok' ? 'Data aman' : 'Belum dicadangkan'}</b>
        {status.text}
      </div>
      {lockEnabled && (
        <button type="button" onClick={() => { void call('auth:lock').then(() => useLock.setState({ locked: true })); }}
          className="mx-3 mb-3 flex min-h-[44px] items-center gap-2 rounded-md border border-slate-border px-3.5 text-sm font-semibold hover:border-navy"><Lock size={16} aria-hidden="true" />Kunci aplikasi</button>
      )}
    </aside>
  );
}
