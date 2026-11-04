import type { IsoDate } from './types';

export type Preset = 'hari' | 'minggu' | 'bulan' | 'bulan-lalu' | 'tahun' | 'tahun-lalu';

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const parse = (d: string) => d.split('-').map(Number) as [number, number, number];

export function addDays(date: IsoDate, n: number): IsoDate {
  const [y, m, d] = parse(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function fiscalYearRange(fiscalYear: number, startMonth: number): { from: IsoDate; to: IsoDate } {
  const from = `${fiscalYear}-${pad(startMonth)}-01`;
  if (startMonth === 1) return { from, to: `${fiscalYear}-12-31` };
  const endMonth = startMonth - 1;
  return { from, to: `${fiscalYear + 1}-${pad(endMonth)}-${pad(lastDay(fiscalYear + 1, endMonth))}` };
}

/** Tahun buku (diberi nama dari tahun mulainya) yang memuat tanggal atau kunci periode. */
export function fiscalYearOf(dateOrPeriodKey: string, startMonth: number): number {
  const [y, m] = parse(dateOrPeriodKey);
  return m >= startMonth ? y : y - 1;
}

export function presetRange(preset: Preset, today: IsoDate, startMonth: number): { from: IsoDate; to: IsoDate } {
  const [y, m] = parse(today);
  switch (preset) {
    case 'hari': return { from: today, to: today };
    case 'minggu': {
      const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
      const monday = addDays(today, -dow);
      return { from: monday, to: addDays(monday, 6) };
    }
    case 'bulan': return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDay(y, m))}` };
    case 'bulan-lalu': {
      const py = m === 1 ? y - 1 : y; const pm = m === 1 ? 12 : m - 1;
      return { from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${pad(lastDay(py, pm))}` };
    }
    case 'tahun': return fiscalYearRange(fiscalYearOf(today, startMonth), startMonth);
    case 'tahun-lalu': return fiscalYearRange(fiscalYearOf(today, startMonth) - 1, startMonth);
  }
}

export function previousRange(preset: 'hari' | 'minggu' | 'bulan' | 'tahun', today: IsoDate, startMonth: number): { from: IsoDate; to: IsoDate } {
  switch (preset) {
    case 'hari': return presetRange('hari', addDays(today, -1), startMonth);
    case 'minggu': return presetRange('minggu', addDays(today, -7), startMonth);
    case 'bulan': return presetRange('bulan-lalu', today, startMonth);
    case 'tahun': return presetRange('tahun-lalu', today, startMonth);
  }
}
