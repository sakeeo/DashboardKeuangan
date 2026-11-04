// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrintActions } from '@renderer/components/billing/PrintActions';
import { useToast } from '@renderer/components/shared/Toast';

const mockApi = (res: unknown) => { const invoke = vi.fn(async () => res); (window as any).api = { invoke }; return invoke; };

beforeEach(() => { useToast.getState().hide(); });

describe('PrintActions', () => {
  it('PDF memanggil billing:pdf dan menampilkan toast', async () => {
    const invoke = mockApi({ success: true, data: { done: true, filePath: 'C:/x.pdf' } });
    render(<PrintActions kind="INVOICE" id="1" number="INV-1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Simpan PDF INV-1' }));
    expect(invoke).toHaveBeenCalledWith('billing:pdf', { kind: 'INVOICE', id: '1' });
    await vi.waitFor(() => expect(useToast.getState().message).toBe('PDF tersimpan'));
  });
  it('dibatalkan: tanpa toast', async () => {
    const invoke = mockApi({ success: true, data: { done: false } });
    render(<PrintActions kind="INVOICE" id="1" number="INV-1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Simpan PDF INV-1' }));
    await vi.waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(useToast.getState().message).toBeNull();
  });
  it('gagal: toast galat yang jelas', async () => {
    mockApi({ success: false, error: { code: 'INTERNAL', message: 'Disk penuh' } });
    render(<PrintActions kind="INVOICE" id="1" number="INV-1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Simpan PDF INV-1' }));
    await vi.waitFor(() => expect(useToast.getState().message).toBe('Gagal menyimpan PDF: Disk penuh'));
  });
});
