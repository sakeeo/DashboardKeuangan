// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QuickEntryModal } from '@renderer/components/transactions/QuickEntryModal';
import { Toast, useToast } from '@renderer/components/shared/Toast';
import { openQuickEntry, useQuickEntry } from '@renderer/lib/quick-entry';

let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-04T10:00:00'));
  useQuickEntry.setState({ open: false, mode: 'in' });
  useToast.getState().hide();
  invoke = vi.fn(async (channel: string) => {
    const data: Record<string, unknown> = {
      'category:list': [{ id: 'c1', name: 'Penjualan barang', type: 'INCOME', accountId: 'a1' }, { id: 'c2', name: 'Jasa / layanan', type: 'INCOME', accountId: 'a2' }],
      'financialAccount:list': [{ id: 'f1', name: 'Kas Toko', kind: 'CASH', balance: 0 }, { id: 'f2', name: 'BCA', kind: 'BANK', balance: 0 }],
      'transaction:create': { transactionId: 't1', journalId: 'j1', transactionNumber: 'TRX-202611-0001', deduplicated: false }
    };
    return { success: true, data: data[channel] };
  });
  (window as any).api = { invoke };
});
afterEach(() => { vi.useRealTimers(); });

function open() { render(<><QuickEntryModal /><Toast /></>); act(() => openQuickEntry('in')); }

describe('QuickEntryModal', () => {
  it('jumlah kosong: tampil pesan dan transaction:create tidak dipanggil', async () => {
    open();
    await screen.findByRole('button', { name: 'Penjualan barang' });
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(screen.getByText('Isi jumlah uang lebih dari 0.')).toBeInTheDocument();
    expect(invoke.mock.calls.some((c) => c[0] === 'transaction:create')).toBe(false);
  });

  it('data lengkap mengirim payload INCOME dan menampilkan toast', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Penjualan barang' }));
    await userEvent.click(screen.getByRole('button', { name: 'Kas Toko' }));
    await userEvent.type(screen.getByLabelText('Berapa jumlahnya?'), '750000');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('transaction:create', {
      type: 'INCOME', date: '2026-11-04', amount: 750_000, categoryId: 'c1', financialAccountId: 'f1',
      description: undefined, idempotencyKey: expect.any(String) }));
    expect(await screen.findByText(/tersimpan/)).toBeInTheDocument();
    expect(useQuickEntry.getState().open).toBe(false);
  });
});
