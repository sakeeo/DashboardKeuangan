import { create } from 'zustand';

const KEY = 'kerabat.sidebar';

/** Sidebar ringkas otomatis pada layar sempit. */
export const defaultCollapsed = (viewportWidth: number): boolean => viewportWidth < 1440;

function initial(): boolean {
  const v = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
  if (v === 'collapsed') return true;
  if (v === 'expanded') return false;
  return defaultCollapsed(typeof window !== 'undefined' ? window.innerWidth : 1920);
}

export const useSidebar = create<{ collapsed: boolean; toggle: () => void; drawerOpen: boolean; openDrawer: () => void; closeDrawer: () => void }>((set, get) => ({
  collapsed: initial(),
  drawerOpen: false,
  openDrawer: () => set({ drawerOpen: true }),
  closeDrawer: () => set({ drawerOpen: false }),
  toggle: () => {
    const next = !get().collapsed;
    localStorage.setItem(KEY, next ? 'collapsed' : 'expanded');
    set({ collapsed: next });
  }
}));
