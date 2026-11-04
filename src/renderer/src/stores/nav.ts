import { create } from 'zustand';

export type PageId = 'dashboard' | 'transactions' | 'bills' | 'cash' | 'assets' | 'reports' | 'backup' | 'settings';

export const NAV_ITEMS: { id: PageId; label: string }[] = [
  { id: 'dashboard', label: 'Beranda' },
  { id: 'transactions', label: 'Uang Masuk & Keluar' },
  { id: 'bills', label: 'Tagihan' },
  { id: 'cash', label: 'Kas & Rekening' },
  { id: 'assets', label: 'Aset & Anggaran' },
  { id: 'reports', label: 'Laporan' },
  { id: 'backup', label: 'Cadangan Data' },
  { id: 'settings', label: 'Pengaturan' }
];

export const useNav = create<{ page: PageId; setPage: (p: PageId) => void }>((set) => ({
  page: 'dashboard',
  setPage: (page) => set({ page })
}));
