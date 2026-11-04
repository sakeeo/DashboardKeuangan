import { useEffect } from 'react';
import { openQuickEntry } from '@renderer/lib/quick-entry';
import { NAV_ITEMS, useNav } from '@renderer/stores/nav';

/** F2 = catat uang masuk, F3 = catat uang keluar, Alt+1…8 = pindah menu. */
export function useGlobalShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') { e.preventDefault(); openQuickEntry('in'); return; }
      if (e.key === 'F3') { e.preventDefault(); openQuickEntry('out'); return; }
      if (e.altKey && /^[1-8]$/.test(e.key)) {
        e.preventDefault();
        const item = NAV_ITEMS[Number(e.key) - 1];
        if (item) useNav.getState().setPage(item.id);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
