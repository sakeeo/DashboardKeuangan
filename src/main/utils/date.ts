import { AppError } from '@shared/errors';
import type { IsoDate } from '@shared/types';

export const periodKeyOf = (date: IsoDate): string => date.slice(0, 7);

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthRange(periodKey: string): { start: IsoDate; end: IsoDate } {
  const [y, m] = periodKey.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(lastDayOfMonth(y, m))}` };
}

/** to - from dalam hari (bisa negatif). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  const t = (d: string) => { const [y, m, day] = d.split('-').map(Number); return Date.UTC(y, m - 1, day); };
  return Math.round((t(to) - t(from)) / 86_400_000);
}

export function assertIsoDate(date: string): void {
  let ok = /^\d{4}-\d{2}-\d{2}$/.test(date);
  if (ok) {
    const d = new Date(`${date}T00:00:00Z`);
    ok = !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
  }
  if (!ok) throw new AppError('VALIDATION_ERROR', `Tanggal tidak valid: ${date}`);
}
