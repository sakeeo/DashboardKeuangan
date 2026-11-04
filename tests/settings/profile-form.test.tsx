// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LogoUploader } from '@renderer/components/settings/LogoUploader';
import { ProfileForm } from '@renderer/components/settings/ProfileForm';
import { useToast } from '@renderer/components/shared/Toast';

const profile = { id: '1', name: 'Toko Berkah', businessType: 'RETAIL', address: null, phone: null, email: null, logoDataUrl: null, currency: 'IDR', fiscalYearStart: 1, isSetupCompleted: true };
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async () => ({ success: true, data: profile }));
  (window as any).api = { invoke };
  useToast.getState().hide();
});

describe('ProfileForm', () => {
  it('nama kosong: tampil pesan dan tidak memanggil IPC', async () => {
    render(<ProfileForm profile={profile} onSaved={() => {}} />);
    await userEvent.clear(screen.getByLabelText('Nama usaha'));
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(screen.getByText('Isi nama usaha.')).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });
  it('email salah: pesan Email tidak valid.', async () => {
    render(<ProfileForm profile={profile} onSaved={() => {}} />);
    await userEvent.type(screen.getByLabelText('Email'), 'salah');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(screen.getByText('Email tidak valid.')).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });
  it('isian valid: kirim profil, panggil onSaved, tampil toast', async () => {
    const onSaved = vi.fn();
    render(<ProfileForm profile={profile} onSaved={onSaved} />);
    await userEvent.type(screen.getByLabelText('Alamat'), 'Jl. Merdeka 1');
    await userEvent.type(screen.getByLabelText('Telepon'), '0812-3456');
    await userEvent.type(screen.getByLabelText('Email'), 'toko@contoh.id');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(invoke).toHaveBeenCalledWith('business:updateProfile', { name: 'Toko Berkah', businessType: 'RETAIL', address: 'Jl. Merdeka 1', phone: '0812-3456', email: 'toko@contoh.id' });
    expect(useToast.getState().message).toBe('Profil usaha disimpan');
  });
  it('menampilkan tahun buku hanya baca', () => {
    render(<ProfileForm profile={profile} onSaved={() => {}} />);
    expect(screen.getByText(/Tahun buku dimulai bulan Januari/)).toBeInTheDocument();
  });
});

describe('LogoUploader', () => {
  it('memilih berkas memanggil resize lalu onChange', async () => {
    const onChange = vi.fn(); const resize = vi.fn(async () => 'data:image/png;base64,AAA');
    render(<LogoUploader logo={null} resize={resize} onChange={onChange} />);
    await userEvent.upload(screen.getByLabelText('Pilih logo'), new File(['x'], 'logo.png', { type: 'image/png' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('data:image/png;base64,AAA'));
  });
  it('Hapus logo mengirim null', async () => {
    const onChange = vi.fn();
    render(<LogoUploader logo="data:image/png;base64,AAA" onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Hapus logo' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
  it('berkas > 5 MB ditolak tanpa resize', async () => {
    const resize = vi.fn(); const onChange = vi.fn();
    render(<LogoUploader logo={null} resize={resize} onChange={onChange} />);
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'besar.png', { type: 'image/png' });
    await userEvent.upload(screen.getByLabelText('Pilih logo'), big);
    expect(await screen.findByText('Berkas terlalu besar (maks 5 MB).')).toBeInTheDocument();
    expect(resize).not.toHaveBeenCalled(); expect(onChange).not.toHaveBeenCalled();
  });
});
