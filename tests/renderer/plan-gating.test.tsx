// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrandSwitcher } from '@renderer/components/brand/BrandSwitcher';
import { AssetsPage } from '@renderer/pages/AssetsPage';
import { AdvancedAccountingPage } from '@renderer/pages/advanced/AdvancedAccountingPage';
import { useLicense } from '@renderer/stores/license';
import type { LicenseView } from '@shared/license';

const view = (plan: LicenseView['plan'], readOnly = false): LicenseView => ({ plan, readOnly, readOnlyReason: readOnly ? 'trial_expired' : null, trialDaysLeft: null, issuedTo: null });
const brands = [{ id: 'a', name: 'Toko A', active: true, missing: false }];
beforeEach(() => {
  (window as any).api = { invoke: vi.fn(async (c: string) => ({ success: true, data: c === 'brands:list' ? brands : c === 'business:getProfile' ? null : [] })) };
  useLicense.setState({ view: view('basic'), upgradeOpen: false });
});

describe('Akuntansi Lanjutan', () => {
  it('Basic membuka tab tutup buku dan tab lain berlabel Advance', async () => {
    render(<AdvancedAccountingPage />);
    expect(await screen.findByRole('button', { name: /^Tutup buku \d+$/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Buku Besar · Advance' }));
    expect(useLicense.getState().upgradeOpen).toBe(true);
    expect(screen.getByRole('button', { name: /^Tutup buku \d+$/ })).toBeInTheDocument();
  });
  it('Advance tanpa label', () => {
    useLicense.setState({ view: view('advance') });
    render(<AdvancedAccountingPage />);
    expect(screen.getByRole('button', { name: 'Buku Besar' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('hanya baca menonaktifkan tutup buku', async () => {
    useLicense.setState({ view: view('trial', true) });
    render(<AdvancedAccountingPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Tutup Buku & Kunci Periode' }));
    expect(screen.getByRole('button', { name: /^Tutup buku \d+$/ })).toBeDisabled();
  });
});

describe('Aset dan anggaran', () => {
  it('Basic: tambah aset membuka modal, penyusutan tetap ada', async () => {
    render(<AssetsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Tambah aset · Advance' }));
    expect(useLicense.getState().upgradeOpen).toBe(true);
    expect(screen.getByRole('button', { name: 'Hitung penyusutan sampai bulan ini' })).toBeEnabled();
  });
  it('Basic: anggaran kosong menampilkan ajakan dan tanpa formulir', async () => {
    render(<AssetsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Anggaran biaya' }));
    expect(screen.queryByRole('button', { name: 'Simpan anggaran' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Atur anggaran · Advance' }));
    expect(useLicense.getState().upgradeOpen).toBe(true);
  });
});

describe('Pemilih usaha', () => {
  it('Basic: tambah usaha membuka modal', async () => {
    render(<BrandSwitcher collapsed={false} />);
    await userEvent.click(await screen.findByRole('button', { name: /Ganti usaha/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tambah usaha · Advance' }));
    expect(useLicense.getState().upgradeOpen).toBe(true);
  });
});
