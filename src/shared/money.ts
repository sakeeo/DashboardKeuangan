import { AppError } from './errors';

export function formatIDR(amount: number, options?: { showSign?: boolean; accountingFormat?: boolean }): string {
  const isNegative = amount < 0;
  const absVal = Math.abs(amount);
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absVal);

  if (options?.accountingFormat && isNegative) {
    return `(${formatted})`;
  }
  return isNegative ? `-${formatted}` : (options?.showSign ? `+${formatted}` : formatted);
}

export function assertRupiah(n: unknown, field = 'amount'): asserts n is number {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) {
    throw new AppError('INVALID_AMOUNT', `${field} harus bilangan bulat Rupiah >= 0`, { field, value: n });
  }
}

export function parseRupiah(text: string): number {
  const digits = text.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}
