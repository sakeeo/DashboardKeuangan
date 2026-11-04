// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PayModal } from '@renderer/components/billing/PayModal';
import { todayLocal } from '@renderer/lib/today';

let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async (channel: string) => {
    const data: Record<string, unknown> = {
      'financialAccount:list': [{ id: 'f1', name: 'Kas Toko', kind: 'CASH', balance: 0 }, { id: 'f2', name: 'BCA', kind: 'BANK', balance: 0 }],
      'settlement:pay': { settlementId: 's1', journalId: 'j1', newStatus: 'PARTIALLY_PAID', remaining: 1_000_000 }
    };
    return { success: true, data: data[channel] };
  });
  (window as any).api = { invoke };
});

const doc = { id: 'inv1', type: 'INVOICE' as const, number: 'INV-202601-0001', partyName: 'CV Sejahtera Abadi', outstanding: 3_000_000 };

describe('PayModal', () => {
  it('jumlah bawaan = sisa tagihan', async () => {
    render(<PayModal open doc={doc} onClose={() => {}} />);
    expect(await screen.findByLabelText('Jumlah dibayar')).toHaveValue('3.000.000');
  });
  it('jumlah melebihi sisa ditolak tanpa memanggil settlement:pay', async () => {
    render(<PayModal open doc={doc} onClose={() => {}} />);
    await screen.findByRole('button', { name: 'Kas Toko' });
    const input = screen.getByLabelText('Jumlah dibayar');
    await userEvent.clear(input); await userEvent.type(input, '4000000');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(screen.getByText('Jumlah melebihi sisa tagihan.')).toBeInTheDocument();
    expect(invoke.mock.calls.some((c) => c[0] === 'settlement:pay')).toBe(false);
  });
  it('jumlah valid mengirim payload pelunasan', async () => {
    const onClose = vi.fn();
    render(<PayModal open doc={doc} onClose={onClose} />);
    await screen.findByRole('button', { name: 'Kas Toko' });
    const input = screen.getByLabelText('Jumlah dibayar');
    await userEvent.clear(input); await userEvent.type(input, '2000000');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('settlement:pay', {
      documentType: 'INVOICE', documentId: 'inv1', date: todayLocal(), financialAccountId: 'f1', amount: 2_000_000, referenceNumber: undefined }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
