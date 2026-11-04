// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '@renderer/pages/DashboardPage';
import { useNav } from '@renderer/stores/nav';

(globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

const att = (i: number) => ({ kind: 'INVOICE_OVERDUE', docId: `d${i}`, number: `INV-${i}`, partyName: `Pelanggan ${i}`, dueDate: '2026-10-30', outstanding: 1_000_000, daysOverdue: 5, daysUntilDue: 0 });
const rec = (i: number) => ({ id: `t${i}`, number: `TRX-${i}`, type: 'INCOME', date: '2026-11-0' + (i % 9 + 1), description: `Catatan ${i}`, amount: 1000, status: 'POSTED', accountLabel: 'Kas' });
const acc = (i: number) => ({ id: `f${i}`, name: `Rekening ${i}`, kind: 'BANK', balance: 1000 * i });
const summary = (a: number, r: number, c: number) => ({
  preset: 'bulan', range: { from: '2026-11-01', to: '2026-11-30' }, cash: { total: 5000, accounts: Array.from({ length: c }, (_, i) => acc(i + 1)) },
  income: 4_500_000, expense: 1_070_000, profit: 3_430_000, marginPct: 76, deltaPct: 72,
  receivables: { outstanding: 0, overdueCount: 0 }, payables: { outstanding: 0, overdueCount: 0 },
  attention: Array.from({ length: a }, (_, i) => att(i + 1)), recent: Array.from({ length: r }, (_, i) => rec(i + 1)),
  series: [], budgetAlerts: []
});

function mount(s: ReturnType<typeof summary>) {
  (window as any).api = { invoke: vi.fn(async (ch: string) => ({ success: true, data: ch === 'dashboard:getSummary' ? s : ch === 'business:getProfile' ? { name: 'Toko Berkah', fiscalYearStart: 1 } : [] })) };
  return render(<DashboardPage />);
}
beforeEach(() => useNav.setState({ page: 'dashboard' }));

describe('Dashboard muat satu layar', () => {
  it('6 item perhatian: tampil 3 + tautan +3 lainnya yang membuka Tagihan', async () => {
    mount(summary(6, 0, 1));
    expect(await screen.findByText('Pelanggan 3 belum bayar')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Pelanggan 4 belum bayar')).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: '+3 lainnya' }));
    expect(useNav.getState().page).toBe('bills');
  });
  it('2 item perhatian: tanpa tautan', async () => {
    mount(summary(2, 0, 1));
    await screen.findByText('Pelanggan 2 belum bayar');
    expect(screen.queryByRole('button', { name: /lainnya/ })).toBeNull();
  });
  it('8 catatan terbaru: baris dibatasi tinggi, Lihat Semua membuka Uang Masuk & Keluar', async () => {
    mount(summary(0, 8, 1));
    expect(await screen.findByText('Catatan 3')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Catatan 4')).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Lihat Semua' }));
    expect(useNav.getState().page).toBe('transactions');
  });
  it('saldo tampil terpisah dari untung; rugi memakai label Rugi Bersih', async () => {
    mount({ ...summary(0, 0, 2), profit: -500_000, income: 100_000, expense: 600_000 } as ReturnType<typeof summary>);
    expect(await screen.findByLabelText('Saldo Saat Ini')).toHaveTextContent(/5\.000/);
    expect(screen.getByLabelText('Ringkasan untung')).toHaveTextContent('Rugi Bersih');
  });
  it('tanpa pengingat: empty state ringkas', async () => {
    mount(summary(0, 0, 1));
    expect(await screen.findByText(/Tidak ada yang perlu ditindaklanjuti/)).toBeInTheDocument();
  });
});
