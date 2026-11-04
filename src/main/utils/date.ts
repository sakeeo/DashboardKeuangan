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
