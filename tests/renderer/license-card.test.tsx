// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LicenseCard } from '@renderer/components/settings/LicenseCard';
import { useLicense } from '@renderer/stores/license';
import type { LicenseView } from '@shared/license';

const trial: LicenseView = { plan: 'trial', readOnly: false, readOnlyReason: null, trialDaysLeft: 9, issuedTo: null };
const basic: LicenseView = { plan: 'basic', readOnly: false, readOnlyReason: null, trialDaysLeft: null, issuedTo: 'Toko Budi' };
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async () => ({ success: true, data: null }));
  (window as any).api = { invoke };
  useLicense.setState({ view: trial, upgradeOpen: false });
});

describe('LicenseCard', () => {
  it('menampilkan paket dan sisa hari', () => {
    render(<LicenseCard />);
    expect(screen.getByText('Masa coba, sisa 9 hari')).toBeInTheDocument();
  });
  it('menampilkan nama pembeli', () => {
    useLicense.setState({ view: basic });
    render(<LicenseCard />);
    expect(screen.getByText('Paket Basic')).toBeInTheDocument();
    expect(screen.getByText('Terdaftar atas nama Toko Budi')).toBeInTheDocument();
  });
  it('aktivasi berhasil memperbarui status', async () => {
    invoke.mockResolvedValueOnce({ success: true, data: basic });
    const done = vi.fn();
    render(<LicenseCard onActivated={done} />);
    await userEvent.type(screen.getByLabelText('Kunci lisensi'), 'kunci');
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(invoke).toHaveBeenCalledWith('license:activate', { key: 'kunci' });
    expect(await screen.findByText('Paket Basic')).toBeInTheDocument();
    expect(done).toHaveBeenCalled();
  });
  it('kunci salah menampilkan pesan', async () => {
    invoke.mockResolvedValueOnce({ success: false, error: { code: 'LICENSE_INVALID', message: 'Kunci lisensi tidak valid' } });
    render(<LicenseCard />);
    await userEvent.type(screen.getByLabelText('Kunci lisensi'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Kunci lisensi tidak valid');
  });
  it('Basic dengan banyak usaha meminta pilihan lalu mengirim brandId', async () => {
    invoke.mockImplementation(async (channel: string, input?: { brandId?: string }) => {
      if (channel === 'brands:list') return { success: true, data: [{ id: 'a', name: 'Toko A', active: true, missing: false }, { id: 'b', name: 'Toko B', active: false, missing: false }] };
      if (!input?.brandId) return { success: false, error: { code: 'LICENSE_BRAND_REQUIRED', message: 'Pilih 1 usaha aktif untuk paket Basic.' } };
      return { success: true, data: basic };
    });
    render(<LicenseCard />);
    await userEvent.type(screen.getByLabelText('Kunci lisensi'), 'kunci');
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(await screen.findByText('Usaha lain menjadi hanya baca. Pilihan ini tidak bisa diubah sendiri setelah aktivasi.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Toko B' }));
    await userEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
    expect(invoke).toHaveBeenCalledWith('license:activate', { key: 'kunci', brandId: 'b' });
  });
});
