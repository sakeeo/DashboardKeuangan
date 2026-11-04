// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TransactionsPage } from '@renderer/pages/TransactionsPage';

const rows = [
  { id: 't1', number: 'TRX-1', type: 'INCOME', date: '2026-11-02', description: 'Penjualan grosir', amount: 4_500_000, status: 'POSTED', accountLabel: 'BCA' },
  { id: 't2', number: 'TRX-2', type: 'EXPENSE', date: '2026-11-03', description: 'Listrik', amount: 750_000, status: 'POSTED', accountLabel: 'Kas Toko' }
];
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  invoke = vi.fn(async (channel: string) => ({ success: true, data: channel === 'transaction:list' ? { rows, total: 2 } : [] }));
  (window as any).api = { invoke };
});

describe('TransactionsPage', () => {
  it('menampilkan tabel Daftar catatan dengan header yang benar', async () => {
    render(<TransactionsPage />);
    const table = await screen.findByRole('table', { name: 'Daftar catatan' });
    for (const h of ['Tanggal', 'Keterangan', 'Rekening', 'Jenis', 'Jumlah']) expect(within(table).getByRole('columnheader', { name: new RegExp(h) })).toBeInTheDocument();
    expect(await screen.findByText('Penjualan grosir')).toBeInTheDocument();
  });
  it('klik header Jumlah meminta urutan dari server', async () => {
    render(<TransactionsPage />);
    await screen.findByText('Penjualan grosir');
    await userEvent.click(screen.getByRole('button', { name: /Jumlah/ }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('transaction:list', expect.objectContaining({ sort: { key: 'amount', dir: 'asc' } })));
  });
  it('mengetik di Cari mengirim q ke server', async () => {
    render(<TransactionsPage />);
    await screen.findByText('Penjualan grosir');
    await userEvent.type(screen.getByLabelText('Cari'), 'listrik');
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('transaction:list', expect.objectContaining({ q: 'listrik' })), { timeout: 2000 });
  });
  it('Batalkan catatan membuka dialog alasan', async () => {
    render(<TransactionsPage />);
    await screen.findByText('Penjualan grosir');
    await userEvent.click(screen.getAllByRole('button', { name: 'Batalkan catatan' })[0]);
    expect(await screen.findByText('Batalkan catatan ini?')).toBeInTheDocument();
    expect(screen.getByLabelText('Alasan pembatalan')).toBeInTheDocument();
  });
});
