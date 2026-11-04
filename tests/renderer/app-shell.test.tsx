// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@renderer/App';
import { NAV_ITEMS, useNav } from '@renderer/stores/nav';

beforeEach(() => {
  useNav.setState({ page: 'dashboard' });
  const emptySummary = { preset: 'bulan', range: { from: '2026-11-01', to: '2026-11-30' }, cash: { total: 0, accounts: [] }, income: 0, expense: 0, profit: 0,
    marginPct: 0, deltaPct: null, receivables: { outstanding: 0, overdueCount: 0 }, payables: { outstanding: 0, overdueCount: 0 }, attention: [], recent: [], trend: [], budgetAlerts: [] };
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (window as any).api = { invoke: vi.fn(async (channel: string) => ({ success: true,
    data: channel === 'dashboard:getSummary' ? emptySummary : channel === 'business:getProfile' ? { name: 'Toko Uji', fiscalYearStart: 1 } : channel === 'system:getSchemaVersion' ? { version: 2, tableCount: 26 } : [] })) };
});

describe('App shell', () => {
  it('menampilkan 8 menu dengan bahasa owner', () => {
    render(<App />);
    expect(NAV_ITEMS).toHaveLength(8);
    for (const label of ['Beranda', 'Uang Masuk & Keluar', 'Tagihan', 'Kas & Rekening', 'Aset & Anggaran', 'Laporan', 'Cadangan Data', 'Pengaturan']) {
      expect(screen.getByRole('button', { name: new RegExp(label) })).toBeInTheDocument();
    }
  });
  it('berpindah halaman saat menu diklik dan menandai aria-current', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /Laporan/ }));
    expect(screen.getByRole('button', { name: /Laporan/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Laporan' })).toBeInTheDocument();
  });
  it('HealthPage memanggil system:getSchemaVersion lewat IPC', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /Pengaturan/ }));
    expect(await screen.findByText(/26 tabel/)).toBeInTheDocument();
    expect((window as any).api.invoke).toHaveBeenCalledWith('system:getSchemaVersion', undefined);
  });
});
