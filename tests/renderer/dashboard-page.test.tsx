// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '@renderer/pages/DashboardPage';
import { useQuickEntry } from '@renderer/lib/quick-entry';

(globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

const trend = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].map((month, i) => ({ month, income: i * 1000, expense: i * 500 }));
const summary = (over: Record<string, unknown> = {}) => ({
  preset: 'bulan', range: { from: '2026-11-01', to: '2026-11-30' },
  cash: { total: 101_750_000, accounts: [{ id: 'f1', name: 'Kas Toko', kind: 'CASH', balance: 101_750_000 }] },
  income: 4_500_000, expense: 1_070_000, profit: 3_430_000, marginPct: 76, deltaPct: 72,
  receivables: { outstanding: 0, overdueCount: 0 }, payables: { outstanding: 0, overdueCount: 0 },
  attention: [{ kind: 'INVOICE_OVERDUE', docId: 'inv1', number: 'INV-1', partyName: 'CV Sejahtera Abadi', dueDate: '2026-10-30', outstanding: 2_800_000, daysOverdue: 5, daysUntilDue: 0 }],
  recent: [], series: trend, budgetAlerts: [], ...over
});

let invoke: ReturnType<typeof vi.fn>;
let current = summary();
beforeEach(() => {
  current = summary(); useQuickEntry.setState({ open: false, mode: 'in' });
  invoke = vi.fn(async (channel: string) => ({ success: true, data: channel === 'dashboard:getSummary' ? current : channel === 'business:getProfile' ? { name: 'Toko Berkah', fiscalYearStart: 1 } : [] }));
  (window as any).api = { invoke };
});

describe('DashboardPage', () => {
  it('hero menampilkan untung dan kalimat perubahan', async () => {
    render(<DashboardPage />);
    const hero = await screen.findByLabelText('Ringkasan untung');
    expect(within(hero).getByText(/3\.430\.000/)).toBeInTheDocument();
    expect(within(hero).getByText(/Naik 72% dibanding bulan lalu/)).toBeInTheDocument();
  });
  it('mengganti periode memanggil dashboard:getSummary dengan preset baru', async () => {
    render(<DashboardPage />);
    await screen.findByLabelText('Ringkasan untung');
    await userEvent.click(screen.getByRole('button', { name: 'Hari ini' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('dashboard:getSummary', { preset: 'hari' }));
  });
  it('data kosong menampilkan ajakan mencatat', async () => {
    current = summary({ income: 0, expense: 0, profit: 0, marginPct: 0, deltaPct: null, attention: [] });
    render(<DashboardPage />);
    expect(await screen.findByText(/Belum ada catatan pada periode ini/)).toBeInTheDocument();
  });
  it('tombol Catat Uang Masuk membuka modal catat', async () => {
    render(<DashboardPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Catat Uang Masuk/ }));
    expect(useQuickEntry.getState()).toMatchObject({ open: true, mode: 'in' });
  });
  it('daftar perlu diurus memuat aksi Tandai Lunas', async () => {
    render(<DashboardPage />);
    expect(await screen.findByText('CV Sejahtera Abadi belum bayar')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tandai Lunas' })).toBeInTheDocument();
  });
});
