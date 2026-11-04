import { useEffect, useState } from 'react';
import { ArrowLeftRight, BarChart3, ChevronsLeft, ChevronsRight, FileText, HardDrive, Home, Lock, Package, Settings, Wallet, DollarSign, type LucideIcon } from 'lucide-react';
import { APP_NAME, CREDIT, TAGLINE } from '@shared/brand';
import { call } from '@renderer/lib/api';
import { backupStatus } from '@renderer/lib/backup-copy';
import { useLock } from '@renderer/stores/lock';
import { NAV_ITEMS, useNav, type PageId } from '@renderer/stores/nav';
import { useSidebar } from '@renderer/stores/sidebar';

const ICONS: Record<PageId, LucideIcon> = {
  dashboard: Home, transactions: ArrowLeftRight, bills: FileText, cash: Wallet,
  assets: Package, reports: BarChart3, backup: HardDrive, settings: Settings
};

export function SidebarNavigation({ variant = 'static' }: { variant?: 'static' | 'drawer' }) {
  const { page, setPage } = useNav();
  const { collapsed: storedCollapsed, toggle, closeDrawer } = useSidebar();
  const drawer = variant === 'drawer';
  const collapsed = drawer ? false : storedCollapsed;
  const [status, setStatus] = useState(backupStatus(null, new Date()));
  const [lockEnabled, setLockEnabled] = useState(false);

  useEffect(() => {
    void call('backup:list').then((rows) => {
      const last = Array.isArray(rows) ? rows.find((r) => r.status === 'SUCCESS') : undefined;
      setStatus(backupStatus(last ? new Date(`${last.createdAt.replace(' ', 'T')}Z`) : null, new Date()));
    }).catch(() => undefined);
    void call('auth:status').then((s) => setLockEnabled(!!s?.enabled)).catch(() => undefined);
  }, [page]);

  const statusTitle = status.tone === 'warn' ? 'Perlu dicadangkan' : status.tone === 'ok' ? 'Data aman' : 'Belum dicadangkan';
  const statusColor = status.tone === 'warn' ? 'bg-status-warning/15 text-status-warning-fg' : status.tone === 'ok' ? 'bg-accent/10 text-fg-subtle' : 'bg-background text-fg-subtle';
  return (
    <aside className={`flex shrink-0 flex-col border-r border-line bg-surface ${collapsed ? 'w-16' : 'w-[236px]'}`}>
      <div className={`flex items-center gap-3 pb-3 pt-4 ${collapsed ? 'justify-center px-2' : 'px-5'}`}>
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-primary text-on-primary" aria-hidden="true"><DollarSign size={22} /></div>
        {!collapsed && (
          <div className="min-w-0">
            <b className="block truncate font-headline text-lg leading-tight">{APP_NAME}</b>
            <small className="block text-[11px] leading-tight text-fg-muted">{TAGLINE}</small>
          </div>
        )}
      </div>
      <nav aria-label="Navigasi utama" className={`min-h-0 flex-1 overflow-y-auto py-2 ${collapsed ? 'px-2' : 'px-3'}`}>
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item.id];
          const active = page === item.id;
          return (
            <button key={item.id} type="button" onClick={() => { setPage(item.id); if (drawer) closeDrawer(); }} aria-current={active ? 'page' : undefined} aria-label={item.label} title={item.label}
              className={`mb-1.5 flex min-h-[44px] w-full items-center whitespace-nowrap rounded-md text-left text-sm font-medium transition-colors ${collapsed ? 'justify-center' : 'gap-3 px-3'} ${
                active ? 'bg-primary text-on-primary' : 'text-fg-subtle hover:bg-background hover:text-fg'}`}>
              <Icon size={20} aria-hidden="true" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>
      {collapsed
        ? <div role="status" title={`${statusTitle}. ${status.text}`} aria-label={statusTitle} className={`mx-2 mb-2 grid h-10 place-items-center rounded-md ${statusColor}`}><HardDrive size={18} aria-hidden="true" /></div>
        : (
          <div className={`mx-3 mb-2 rounded-md p-3 text-[13px] ${statusColor}`} role="status">
            <b className="block text-fg">{statusTitle}</b>
            {status.text}
          </div>
        )}
      {lockEnabled && (
        <button type="button" onClick={() => { void call('auth:lock').then(() => useLock.setState({ locked: true })); }} aria-label="Kunci aplikasi" title="Kunci aplikasi"
          className={`mb-2 flex min-h-[44px] items-center rounded-md border border-line text-sm font-semibold hover:border-fg ${collapsed ? 'mx-2 justify-center' : 'mx-3 gap-2 px-3.5'}`}>
          <Lock size={16} aria-hidden="true" />{!collapsed && 'Kunci aplikasi'}
        </button>
      )}
      {!drawer && <button type="button" onClick={toggle} aria-label={collapsed ? 'Perluas menu' : 'Kecilkan menu'} title={collapsed ? 'Perluas menu' : 'Kecilkan menu'}
        className={`mb-3 flex min-h-[40px] items-center rounded-md text-sm text-fg-muted hover:bg-background hover:text-fg ${collapsed ? 'mx-2 justify-center' : 'mx-3 gap-2 px-3.5'}`}>
        {collapsed ? <ChevronsRight size={18} aria-hidden="true" /> : <><ChevronsLeft size={18} aria-hidden="true" />Kecilkan menu</>}
      </button>}
      {!collapsed && <p className="px-5 pb-3 text-[11px] text-fg-muted">{CREDIT}</p>}
    </aside>
  );
}
