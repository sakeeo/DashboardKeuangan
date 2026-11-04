import { formatIDR } from '@shared/money';

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function formatAmountCell(n: number): string {
  return formatIDR(n, { accountingFormat: true });
}

const parts = (d: string) => d.split('-').map(Number) as [number, number, number];
const short = (d: string) => { const [y, m, day] = parts(d); return `${day} ${SHORT[m - 1]} ${y}`; };

export function periodLabel(from: string, to: string): string {
  if (from === to) return short(from);
  const [fy, fm, fd] = parts(from); const [ty, tm, td] = parts(to);
  const lastDay = new Date(Date.UTC(fy, fm, 0)).getUTCDate();
  if (fy === ty && fm === tm && fd === 1 && td === lastDay) return `${LONG[fm - 1]} ${fy}`;
  return `${short(from)} – ${short(to)}`;
}
