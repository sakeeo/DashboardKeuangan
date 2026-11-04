import { create } from 'zustand';
import { useToast } from '@renderer/components/shared/Toast';
import { call, setAccessErrorHandler } from '@renderer/lib/api';
import type { LicenseView } from '@shared/license';

interface LicenseStoreState {
  view: LicenseView | null;
  upgradeOpen: boolean;
  refresh: () => Promise<void>;
  setView: (view: LicenseView) => void;
  openUpgrade: () => void;
  closeUpgrade: () => void;
}

export const useLicense = create<LicenseStoreState>((set) => ({
  view: null,
  upgradeOpen: false,
  refresh: async () => {
    try { set({ view: (await call('license:status')) ?? null }); } catch { /* Router tetap menegakkan aturan. */ }
  },
  setView: (view) => set({ view }),
  openUpgrade: () => set({ upgradeOpen: true }),
  closeUpgrade: () => set({ upgradeOpen: false })
}));

export const useIsBasic = () => useLicense((s) => s.view?.plan === 'basic');
export const useReadOnly = () => useLicense((s) => !!s.view?.readOnly);

setAccessErrorHandler((code, message) => {
  if (code === 'PLAN_REQUIRED') { useLicense.getState().openUpgrade(); return; }
  useToast.getState().show(message);
  void useLicense.getState().refresh();
});
