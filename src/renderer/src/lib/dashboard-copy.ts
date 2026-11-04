import type { AttentionItem } from '@main/services/billing/aging.service';
import { formatThousands } from './amount-input';

export type DashboardPreset = 'hari' | 'minggu' | 'bulan' | 'tahun';

export const PRESET_LABEL: Record<DashboardPreset, { label: string; compare: string }> = {
  hari: { label: 'hari ini', compare: 'kemarin' }, minggu: { label: 'minggu ini', compare: 'minggu lalu' },
  bulan: { label: 'bulan ini', compare: 'bulan lalu' }, tahun: { label: 'tahun ini', compare: 'tahun lalu' }
};

export function greeting(hour: number, name: string): string {
  const w = hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam';
  return `Selamat ${w}, ${name}`;
}

export function describeProfit(s: { profit: number; income: number; expense: number; marginPct: number; deltaPct: number | null; compareLabel: string }):
  { tone: 'good' | 'bad' | 'empty'; badge: string; sentence: string } {
  if (s.income === 0 && s.expense === 0) {
    return { tone: 'empty', badge: 'Belum ada catatan', sentence: 'Belum ada catatan pada periode ini. Mulai dengan mencatat uang masuk atau uang keluar.' };
  }
  if (s.profit < 0) {
    return { tone: 'bad', badge: 'Pengeluaran lebih besar dari pemasukan',
      sentence: `Pengeluaran lebih besar Rp ${formatThousands(String(-s.profit))} dari pemasukan. Periksa pengeluaran terbesar Anda.` };
  }
  let sentence = `Dari setiap Rp 100 yang masuk, Rp ${s.marginPct} jadi untung.`;
  if (s.deltaPct !== null) sentence += ` ${s.deltaPct >= 0 ? 'Naik' : 'Turun'} ${Math.abs(s.deltaPct)}% dibanding ${s.compareLabel}.`;
  return { tone: 'good', badge: 'Usaha Anda sehat', sentence };
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function trendInsight(trend: { month: string; income: number }[]): string | null {
  const last = trend.at(-1);
  if (!last || last.income <= 0) return null;
  if (trend.some((t) => t.income > last.income)) return null;
  return `${MONTHS[Number(last.month.slice(5, 7)) - 1]} adalah bulan terbaik Anda dalam 6 bulan terakhir.`;
}

export function attentionText(i: AttentionItem): { title: string; status: string; actionLabel: string } {
  if (i.kind === 'INVOICE_OVERDUE') return { title: `${i.partyName} belum bayar`, status: `Terlambat ${i.daysOverdue} hari`, actionLabel: 'Tandai Lunas' };
  if (i.kind === 'BILL_OVERDUE') return { title: `Bayar ${i.partyName}`, status: `Terlambat ${i.daysOverdue} hari`, actionLabel: 'Bayar Sekarang' };
  return { title: `Bayar ${i.partyName}`, status: i.daysUntilDue === 0 ? 'Jatuh tempo hari ini' : `Jatuh tempo ${i.daysUntilDue} hari lagi`, actionLabel: 'Bayar Sekarang' };
}
