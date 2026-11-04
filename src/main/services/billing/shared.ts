import { AppError } from '@shared/errors';
import type { IsoDate } from '@shared/types';

export type DocStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'VOID';
export type DocKind = 'INVOICE' | 'BILL';

export function computeStatus(total: number, paid: number, dueDate: IsoDate, today: IsoDate): DocStatus {
  if (paid === total) return 'PAID';
  if (dueDate < today) return 'OVERDUE';
  if (paid > 0) return 'PARTIALLY_PAID';
  return 'UNPAID';
}

export interface DocLineInput { accountId: string; itemName: string; quantity: number; unitPrice: number }

export function priceLines(lines: DocLineInput[]): { lines: (DocLineInput & { subtotal: number })[]; total: number } {
  const priced = lines.map((l, i) => {
    if (!Number.isSafeInteger(l.quantity) || l.quantity <= 0) throw new AppError('INVALID_AMOUNT', 'Jumlah barang harus bilangan bulat > 0', { line: i });
    if (!Number.isSafeInteger(l.unitPrice) || l.unitPrice < 0) throw new AppError('INVALID_AMOUNT', 'Harga harus bilangan bulat Rupiah >= 0', { line: i });
    return { ...l, subtotal: l.quantity * l.unitPrice };
  });
  const total = priced.reduce((s, l) => s + l.subtotal, 0);
  if (total <= 0) throw new AppError('INVALID_AMOUNT', 'Total tagihan harus lebih dari 0');
  return { lines: priced, total };
}

export function sumByAccount(lines: { accountId: string; subtotal: number }[]): { accountId: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const l of lines) map.set(l.accountId, (map.get(l.accountId) ?? 0) + l.subtotal);
  return [...map].map(([accountId, amount]) => ({ accountId, amount }));
}

export const DOC = {
  INVOICE: { table: 'invoices', numCol: 'invoice_number', dateCol: 'invoice_date', lineTable: 'invoice_lines', fk: 'invoice_id', lineAcc: 'revenue_account_id', prefix: 'INV' },
  BILL: { table: 'bills', numCol: 'bill_number', dateCol: 'bill_date', lineTable: 'bill_lines', fk: 'bill_id', lineAcc: 'expense_or_asset_account_id', prefix: 'BIL' }
} as const;
