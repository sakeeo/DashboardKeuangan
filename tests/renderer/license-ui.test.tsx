// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LicenseBanner } from '@renderer/components/license/LicenseBanner';
import { UpgradeModal } from '@renderer/components/license/UpgradeModal';
import { call } from '@renderer/lib/api';
import { openQuickEntry, useQuickEntry } from '@renderer/lib/quick-entry';
import { useLicense } from '@renderer/stores/license';
import { useNav } from '@renderer/stores/nav';
import type { LicenseView } from '@shared/license';

const view = (o: Partial<LicenseView>): LicenseView => ({ plan: 'trial', readOnly: false, readOnlyReason: null, trialDaysLeft: 10, issuedTo: null, ...o });
let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  invoke = vi.fn(async () => ({ success: true, data: view({}) }));
  (window as any).api = { invoke };
  useLicense.setState({ view: null, upgradeOpen: false });
  useQuickEntry.setState({ open: false });
});

describe('LicenseBanner', () => {
  it('tidak tampil saat trial masih lebih dari 3 hari', () => {
    useLicense.setState({ view: view({ trialDaysLeft: 4 }) });
    const { container } = render(<LicenseBanner />);
    expect(container).toBeEmptyDOMElement();
  });
  it('tampil di 3 hari terakhir', () => {
    useLicense.setState({ view: view({ trialDaysLeft: 3 }) });
    render(<LicenseBanner />);
    expect(screen.getByRole('status')).toHaveTextContent('Masa coba tersisa 3 hari');
  });
  it('hanya baca: tautan ke Pengaturan', async () => {
    useLicense.setState({ view: view({ readOnly: true, readOnlyReason: 'trial_expired', trialDaysLeft: 0 }) });
    render(<LicenseBanner />);
    expect(screen.getByRole('status')).toHaveTextContent('Masa coba sudah berakhir');
    await userEvent.click(screen.getByRole('button', { name: 'Masukkan kunci lisensi' }));
    expect(useNav.getState().page).toBe('settings');
  });
});

describe('penanganan galat terpusat', () => {
  it('PLAN_REQUIRED membuka modal perbandingan', async () => {
    invoke.mockResolvedValueOnce({ success: false, error: { code: 'PLAN_REQUIRED', message: 'perlu Advance' } });
    render(<UpgradeModal />);
    await expect(call('journal:list', {})).rejects.toMatchObject({ code: 'PLAN_REQUIRED' });
    expect(await screen.findByRole('dialog')).toHaveTextContent('Paket Advance');
  });
  it('READ_ONLY memuat ulang status', async () => {
    invoke.mockResolvedValueOnce({ success: false, error: { code: 'READ_ONLY', message: 'hanya baca' } });
    await expect(call('transaction:list', {})).rejects.toMatchObject({ code: 'READ_ONLY' });
    await waitFor(() => expect(useLicense.getState().view).not.toBeNull());
  });
});

describe('openQuickEntry', () => {
  it('tidak membuka formulir saat hanya baca', () => {
    useLicense.setState({ view: view({ readOnly: true, readOnlyReason: 'trial_expired' }) });
    openQuickEntry('in');
    expect(useQuickEntry.getState().open).toBe(false);
  });
  it('membuka formulir saat status belum dimuat', () => {
    openQuickEntry('in');
    expect(useQuickEntry.getState().open).toBe(true);
  });
});
