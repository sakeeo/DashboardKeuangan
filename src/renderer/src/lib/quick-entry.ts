import { create } from 'zustand';
import { useToast } from '@renderer/components/shared/Toast';
import { useLicense } from '@renderer/stores/license';

export interface QuickEntryDraft { amount: number; categoryId: string | null; financialAccountId: string | null }

export function validateQuickEntry(d: QuickEntryDraft): { amount?: string; categoryId?: string; financialAccountId?: string } {
  const errors: { amount?: string; categoryId?: string; financialAccountId?: string } = {};
  if (!(d.amount > 0)) errors.amount = 'Isi jumlah uang lebih dari 0.';
  if (!d.categoryId) errors.categoryId = 'Pilih untuk apa uang ini.';
  if (!d.financialAccountId) errors.financialAccountId = 'Pilih rekening.';
  return errors;
}

export const useQuickEntry = create<{ open: boolean; mode: 'in' | 'out'; openModal: (m: 'in' | 'out') => void; close: () => void }>((set) => ({
  open: false,
  mode: 'in',
  openModal: (mode) => set({ open: true, mode }),
  close: () => set({ open: false })
}));

export function openQuickEntry(mode: 'in' | 'out'): void {
  if (useLicense.getState().view?.readOnly) { useToast.getState().show('Data hanya bisa dibaca. Masukkan kunci lisensi di Pengaturan.'); return; }
  useQuickEntry.getState().openModal(mode);
}

export function newKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `key-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
