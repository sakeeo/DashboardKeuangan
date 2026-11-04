import { useEffect, useState } from 'react';
import { ArrowLeftRight, BarChart3, ChevronsLeft, ChevronsRight, FileText, HardDrive, Home, Lock, Package, Settings, Wallet, type LucideIcon } from 'lucide-react';
import { BrandSwitcher } from '@renderer/components/brand/BrandSwitcher';
import { call } from '@renderer/lib/api';
import { backupStatus } from '@renderer/lib/backup-copy';
import { useLock } from '@renderer/stores/lock';
import { NAV_ITEMS, useNav, type PageId } from '@renderer/stores/nav';
import { useSidebar } from '@renderer/stores/sidebar';

const ICONS: Record<PageId, LucideIcon> = {
  dashboard: Home, transactions: ArrowLeftRight, bills: FileText, cash: Wallet,
  assets: Package, reports: BarChart3, backup: HardDrive, settings: Settings
};

/** Sidebar teal Design System v2 (bagian 6.1): item berbaris ikon + label, atau ikon saja. */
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
  const dot = status.tone === 'warn' ? 'bg-status-warning' : status.tone === 'ok' ? 'bg-status-success' : 'bg-side-fg';
  const shell = drawer
    ? 'h-full w-72 rounded-r-3xl'
    : `absolute bottom-5 left-5 top-5 transition-[width] duration-200 ${collapsed ? 'w-[126px] pr-[62px]' : 'w-72 pr-12'} rounded-3xl`;
  return (
    <aside data-collapsed={collapsed} className={`side-gradient flex shrink-0 flex-col pb-3 pt-4 text-side-fg ${shell}`}>
      <div className={`pb-3 ${collapsed ? 'px-1.5' : 'pl-5 pr-1'}`}>
        <BrandSwitcher collapsed={collapsed} onNavigate={drawer ? closeDrawer : undefined} />
      </div>
      <nav aria-label="Navigasi utama" className={`min-h-0 flex-1 space-y-2.5 overflow-y-auto py-1 ${collapsed ? 'px-1.5' : 'pl-5 pr-1'}`}>
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item.id];
          const active = page === item.id;
          return (
            <button key={item.id} type="button" onClick={() => { setPage(item.id); if (drawer) closeDrawer(); }} aria-current={active ? 'page' : undefined} aria-label={item.label} title={item.label}
              className={`group flex min-h-[44px] w-full items-center whitespace-nowrap rounded-md text-left text-[15px] ${collapsed ? 'justify-center' : 'gap-3.5'} ${active ? 'font-bold text-side-on' : 'font-medium hover:text-side-on'}`}>
              <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-md transition-colors ${active ? 'bg-side-on text-side ring-2 ring-side-on/35' : 'bg-side-tile group-hover:bg-side-tile/70'}`}><Icon size={20} /></span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>
      <div className={`border-t border-side-fg/15 pt-3 ${collapsed ? 'px-1.5' : 'pl-5 pr-1'}`}>
        {collapsed
          ? <div role="status" title={`${statusTitle}. ${status.text}`} aria-label={statusTitle} className="mb-2 grid h-10 place-items-center"><span className={`h-2 w-2 rounded-full ${dot}`} /></div>
          : (
            <div className="mb-2 rounded-md bg-side-tile/60 p-3 text-[13px]" role="status">
              <b className="flex items-center gap-1.5 text-side-on"><span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />{statusTitle}</b>
              {status.text}
            </div>
          )}
        {lockEnabled && (
          <button type="button" onClick={() => { void call('auth:lock').then(() => useLock.setState({ locked: true })); }} aria-label="Kunci aplikasi" title="Kunci aplikasi"
            className={`mb-2 flex min-h-[40px] w-full items-center rounded-md border border-side-fg/30 text-sm font-semibold hover:bg-side-tile ${collapsed ? 'justify-center' : 'gap-2 px-3.5'}`}>
            <Lock size={16} aria-hidden="true" />{!collapsed && 'Kunci aplikasi'}
          </button>
        )}
        {!drawer && <button type="button" onClick={toggle} aria-label={collapsed ? 'Perluas menu' : 'Kecilkan menu'} title={collapsed ? 'Perluas menu' : 'Kecilkan menu'}
          className={`flex min-h-[36px] w-full items-center rounded-md text-sm hover:text-side-on ${collapsed ? 'justify-center' : 'gap-2 px-3.5'}`}>
          {collapsed ? <ChevronsRight size={18} aria-hidden="true" /> : <><ChevronsLeft size={18} aria-hidden="true" />Kecilkan menu</>}
        </button>}
      </div>
    </aside>
  );
}
