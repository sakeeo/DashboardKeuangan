// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandSwitcher } from '@renderer/components/brand/BrandSwitcher';
import { useNav } from '@renderer/stores/nav';

const brands = [
  { id: 'a', name: 'Toko A', active: true, missing: false },
  { id: 'b', name: 'Toko B', active: false, missing: false },
  { id: 'c', name: 'Toko C', active: false, missing: true }
];
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async (channel: string) => ({ success: true, data: channel === 'brands:list' ? brands : null }));
  (window as any).api = { invoke };
  useNav.setState({ page: 'dashboard' });
});

describe('BrandSwitcher', () => {
  it('tidak tampil bila daftar brand tidak ada', async () => {
    (window as any).api = { invoke: vi.fn(async () => ({ success: true, data: { bukan: 'daftar' } })) };
    const { container } = render(<BrandSwitcher collapsed={false} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('menampilkan brand aktif dan membuka daftar', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    expect(await screen.findByRole('dialog', { name: 'Pilih usaha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Toko C (berkas tidak ditemukan)' })).toBeDisabled();
  });

  it('memilih brand lain meminta konfirmasi lalu memanggil brands:switch', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Toko B' }));
    expect(await screen.findByText('Pindah ke Toko B?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pindah' }));
    expect(invoke).toHaveBeenCalledWith('brands:switch', { id: 'b' });
  });

  it('Tambah usaha memanggil brands:create dengan nama yang diketik', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tambah usaha' }));
    await userEvent.type(screen.getByLabelText('Nama usaha'), 'Toko Baru');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(invoke).toHaveBeenCalledWith('brands:create', { name: 'Toko Baru' });
  });

  it('Kelola usaha membuka halaman Pengaturan', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Kelola usaha' }));
    expect(useNav.getState().page).toBe('settings');
  });
});
