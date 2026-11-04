import { daysBetweenIso } from './today';

export type DocStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'VOID';

export function statusLabel(s: DocStatus): string {
  return { UNPAID: 'Belum dibayar', PARTIALLY_PAID: 'Dibayar sebagian', PAID: 'Lunas', OVERDUE: 'Terlambat', VOID: 'Dibatalkan' }[s];
}

export function statusTone(s: DocStatus): 'success' | 'warning' | 'error' | 'info' {
  return { UNPAID: 'info', PARTIALLY_PAID: 'warning', PAID: 'success', OVERDUE: 'error', VOID: 'warning' }[s] as 'success' | 'warning' | 'error' | 'info';
}

export function describeDue(dueDate: string, today: string): string {
  const d = daysBetweenIso(today, dueDate);
  if (d < 0) return `Terlambat ${-d} hari`;
  if (d === 0) return 'Jatuh tempo hari ini';
  return `Jatuh tempo ${d} hari lagi`;
}

export function validatePayment(amount: number, outstanding: number): string | null {
  if (!(amount > 0)) return 'Isi jumlah uang lebih dari 0.';
  if (amount > outstanding) return 'Jumlah melebihi sisa tagihan.';
  return null;
}
