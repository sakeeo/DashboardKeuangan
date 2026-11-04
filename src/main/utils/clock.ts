import type { IsoDate } from '@shared/types';

/** Tanggal lokal komputer 'YYYY-MM-DD'. Hanya lapisan IPC yang boleh memanggil ini. */
export function todayLocal(): IsoDate {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Stempel nama berkas lokal 'YYYYMMDD_HHmmss'. */
export function stampNow(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
