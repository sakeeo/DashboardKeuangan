import { describe, expect, it } from 'vitest';
import { attentionText, describeProfit, greeting, trendInsight } from '@renderer/lib/dashboard-copy';

describe('dashboard-copy', () => {
  it('greeting menurut jam', () => {
    expect(greeting(9, 'Pak Budi')).toBe('Selamat pagi, Pak Budi');
    expect(greeting(13, 'Pak Budi')).toBe('Selamat siang, Pak Budi');
    expect(greeting(17, 'Pak Budi')).toBe('Selamat sore, Pak Budi');
    expect(greeting(20, 'Pak Budi')).toBe('Selamat malam, Pak Budi');
  });
  it('describeProfit: sehat, rugi, kosong', () => {
    expect(describeProfit({ profit: 3_430_000, income: 4_500_000, expense: 1_070_000, marginPct: 76, deltaPct: 72, compareLabel: 'bulan lalu' }))
      .toEqual({ tone: 'good', badge: 'Usaha Anda sehat', sentence: 'Dari setiap Rp 100 yang masuk, Rp 76 jadi untung. Naik 72% dibanding bulan lalu.' });
    expect(describeProfit({ profit: 1, income: 10, expense: 9, marginPct: 10, deltaPct: -5, compareLabel: 'kemarin' }).sentence).toContain('Turun 5% dibanding kemarin.');
    expect(describeProfit({ profit: 1, income: 10, expense: 9, marginPct: 10, deltaPct: null, compareLabel: 'kemarin' }).sentence).toBe('Dari setiap Rp 100 yang masuk, Rp 10 jadi untung.');
    expect(describeProfit({ profit: -500_000, income: 1_000_000, expense: 1_500_000, marginPct: -50, deltaPct: null, compareLabel: 'x' }))
      .toEqual({ tone: 'bad', badge: 'Pengeluaran lebih besar dari pemasukan', sentence: 'Pengeluaran lebih besar Rp 500.000 dari pemasukan. Periksa pengeluaran terbesar Anda.' });
    expect(describeProfit({ profit: 0, income: 0, expense: 0, marginPct: 0, deltaPct: null, compareLabel: 'x' }).tone).toBe('empty');
  });
  it('trendInsight', () => {
    expect(trendInsight([{ month: '2026-10', income: 3_000_000 }, { month: '2026-11', income: 4_500_000 }])).toBe('November adalah bulan terbaik Anda dalam 6 bulan terakhir.');
    expect(trendInsight([{ month: '2026-10', income: 9_000_000 }, { month: '2026-11', income: 4_500_000 }])).toBeNull();
    expect(trendInsight([{ month: '2026-11', income: 0 }])).toBeNull();
  });
  it('attentionText', () => {
    const base = { docId: 'd', number: 'N', dueDate: '2026-11-10', outstanding: 1, daysOverdue: 0, daysUntilDue: 0 };
    expect(attentionText({ ...base, kind: 'INVOICE_OVERDUE', partyName: 'CV Sejahtera Abadi', daysOverdue: 5 }))
      .toEqual({ title: 'CV Sejahtera Abadi belum bayar', status: 'Terlambat 5 hari', actionLabel: 'Tandai Lunas' });
    expect(attentionText({ ...base, kind: 'BILL_DUE_SOON', partyName: 'PT Sumber Makmur', daysUntilDue: 3 }))
      .toEqual({ title: 'Bayar PT Sumber Makmur', status: 'Jatuh tempo 3 hari lagi', actionLabel: 'Bayar Sekarang' });
    expect(attentionText({ ...base, kind: 'BILL_DUE_SOON', partyName: 'P', daysUntilDue: 0 }).status).toBe('Jatuh tempo hari ini');
  });
});
