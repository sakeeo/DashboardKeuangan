import { create } from 'zustand';

/** Dinaikkan setiap data berubah agar halaman yang menampilkan data memuat ulang. */
export const useDataVersion = create<{ version: number; bump: () => void }>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 }))
}));
