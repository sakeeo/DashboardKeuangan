// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandManager } from '@renderer/components/settings/BrandManager';

const brands = [
  { id: 'a', name: 'Toko A', active: true, missing: false },
  { id: 'b', name: 'Toko B', active: false, missing: false }
];
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async (channel: string) => ({ success: true, data: channel === 'brands:list' ? brands : null }));
  (window as any).api = { invoke };
});

describe('BrandManager', () => {
  it('daftar brand; Hapus nonaktif untuk brand aktif', async () => {
    render(<BrandManager />);
    expect(await screen.findByText('Toko B')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus Toko A' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hapus Toko B' })).toBeEnabled();
  });
  it('ganti nama memanggil brands:rename', async () => {
    render(<BrandManager />);
    await userEvent.click(await screen.findByRole('button', { name: 'Ganti nama Toko B' }));
    const input = screen.getByLabelText('Nama usaha');
    await userEvent.clear(input); await userEvent.type(input, 'Toko Baru');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('brands:rename', { id: 'b', name: 'Toko Baru' }));
  });
  it('hapus butuh mengetik nama usaha', async () => {
    render(<BrandManager />);
    await userEvent.click(await screen.findByRole('button', { name: 'Hapus Toko B' }));
    const confirm = screen.getByRole('button', { name: 'Hapus permanen' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Ketik nama usaha untuk menghapus'), 'Toko B');
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('brands:delete', { id: 'b', confirmName: 'Toko B' }));
  });
});
