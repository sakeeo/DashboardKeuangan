import { create } from 'zustand';

export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'kerabat.theme';
const prefersDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

export const resolveTheme = (pref: ThemePref, systemDark: boolean): 'light' | 'dark' => (pref === 'system' ? (systemDark ? 'dark' : 'light') : pref);
export function loadThemePref(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}
export function applyTheme(pref: ThemePref): 'light' | 'dark' {
  const resolved = resolveTheme(pref, prefersDark());
  document.documentElement.dataset.theme = resolved;
  localStorage.setItem(KEY, pref);
  return resolved;
}
export const useTheme = create<{ pref: ThemePref; resolved: 'light' | 'dark'; setPref: (p: ThemePref) => void }>((set) => ({
  pref: 'system', resolved: 'light',
  setPref: (pref) => set({ pref, resolved: applyTheme(pref) })
}));
/** Panggil sekali sebelum render pertama; mengikuti perubahan tema OS saat pilihan = system. */
export function initTheme(): void {
  const pref = loadThemePref();
  useTheme.setState({ pref, resolved: applyTheme(pref) });
  if (typeof matchMedia === 'function') matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (useTheme.getState().pref === 'system') useTheme.setState({ resolved: applyTheme('system') });
  });
}
