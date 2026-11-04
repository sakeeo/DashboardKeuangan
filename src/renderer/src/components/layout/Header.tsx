import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { useSidebar } from '@renderer/stores/sidebar';
import { APP_NAME } from '@shared/brand';
import { call } from '@renderer/lib/api';
import { useDataVersion } from '@renderer/stores/data';

export function Header() {
  const version = useDataVersion((s) => s.version);
  const [biz, setBiz] = useState<{ name: string; logoDataUrl: string | null } | null>(null);
  useEffect(() => { void call('business:getProfile').then((p) => setBiz(p ? { name: p.name, logoDataUrl: p.logoDataUrl } : null)).catch(() => setBiz(null)); }, [version]);
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-4 lg:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" aria-label="Buka menu" onClick={() => useSidebar.getState().openDrawer()} className="grid h-9 w-9 place-items-center rounded-md border border-line lg:hidden"><Menu size={18} aria-hidden="true" /></button>
        {biz?.logoDataUrl
          ? <img src={biz.logoDataUrl} alt="Logo usaha" className="h-9 w-9 rounded-md object-contain" />
          : <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-full bg-primary font-headline text-sm font-bold text-on-primary">{(biz?.name ?? 'U').charAt(0).toUpperCase()}</span>}
        <b className="truncate font-headline text-base">{biz?.name ?? APP_NAME}</b>
      </div>
    </header>
  );
}
