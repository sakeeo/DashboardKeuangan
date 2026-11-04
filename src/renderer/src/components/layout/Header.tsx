import { useEffect, useState } from 'react';
import { ChevronDown, Menu, Moon, Sun } from 'lucide-react';
import { BrandLogo } from '@renderer/components/brand/BrandLogo';
import { useSidebar } from '@renderer/stores/sidebar';
import { useTheme } from '@renderer/theme/theme';
import { APP_NAME, CREDIT, TAGLINE } from '@shared/brand';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';

/** Topbar Design System v2 (bagian 6.2): merek di kiri; tema dan pengguna di kanan. */
export function Header() {
  const version = useDataVersion((s) => s.version);
  const { resolved, setPref } = useTheme();
  const [biz, setBiz] = useState<{ name: string; logoDataUrl: string | null } | null>(null);
  useEffect(() => { void call('business:getProfile').then((p) => setBiz(p ? { name: p.name, logoDataUrl: p.logoDataUrl } : null)).catch(() => setBiz(null)); }, [version]);
  const dark = resolved === 'dark';
  return (
    <header className="relative flex shrink-0 items-center gap-2.5 px-4 pb-2 pt-4 lg:px-6">
      <button type="button" aria-label="Buka menu" onClick={() => useSidebar.getState().openDrawer()} className="grid h-9 w-9 place-items-center rounded-md bg-ctl text-ctl-fg lg:hidden"><Menu size={18} aria-hidden="true" /></button>
      <div className="mr-auto flex min-w-0 items-center gap-2.5">
        <BrandLogo size={36} className="shrink-0 drop-shadow" />
        <div className="min-w-0 leading-tight">
          <p className="truncate font-headline text-[15px] font-bold">{APP_NAME} <span className="font-body text-xs font-medium text-fg-muted">{CREDIT}</span></p>
          <p className="hidden truncate text-[11px] text-fg-muted sm:block">{TAGLINE}</p>
        </div>
      </div>
      <button type="button" aria-label={dark ? 'Pakai tema terang' : 'Pakai tema gelap'} title={dark ? 'Pakai tema terang' : 'Pakai tema gelap'} onClick={() => setPref(dark ? 'light' : 'dark')}
        className="grid h-[34px] w-[34px] place-items-center rounded-full bg-ctl text-ctl-fg hover:brightness-95">{dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}</button>
      <div className="flex h-[34px] min-w-0 items-center gap-2 rounded-md bg-ctl py-0 pl-1 pr-3 text-[13px] font-semibold text-ctl-fg">
        {biz?.logoDataUrl
          ? <img src={biz.logoDataUrl} alt="Logo usaha" className="h-[26px] w-[26px] rounded-md object-contain" />
          : <span aria-hidden="true" className="grid h-[26px] w-[26px] place-items-center rounded-md bg-primary font-headline text-xs font-bold text-on-primary">{(biz?.name ?? 'U').charAt(0).toUpperCase()}</span>}
        <span className="max-w-[220px] truncate">{biz?.name ?? 'Pemilik usaha'}</span>
        <ChevronDown size={14} aria-hidden="true" className="shrink-0" />
      </div>
    </header>
  );
}
