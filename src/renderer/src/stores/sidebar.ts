import { create } from 'zustand';

const KEY = 'umkm.sidebar';

/** Sidebar ringkas otomatis pada layar sempit. */
export const defaultCollapsed = (viewportWidth: number): boolean => viewportWidth < 1440;

function initial(): boolean {
  const v = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
  if (v === 'collapsed') return true;
  if (v === 'expanded') return false;
  return defaultCollapsed(typeof window !== 'undefined' ? window.innerWidth : 1920);
}

export const useSidebar = create<{ collapsed: boolean; toggle: () => void }>((set, get) => ({
  collapsed: initial(),
  toggle: () => {
    const next = !get().collapsed;
    localStorage.setItem(KEY, next ? 'collapsed' : 'expanded');
    set({ collapsed: next });
  }
}));
