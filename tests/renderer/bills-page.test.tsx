// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BillsPage } from '@renderer/pages/BillsPage';

const doc = (id: string, party: string, status = 'SENT') => ({ id, number: `INV-${id}`, partyName: party, dueDate: '2026-12-01', status, total: 1_000_000, outstanding: 1_000_000 });
const emptyBucket = { amount: 0, count: 0 };
const aging = { buckets: { BELUM_JATUH_TEMPO: emptyBucket, '0-30': emptyBucket, '31-60': emptyBucket, '61-90': emptyBucket, '>90': emptyBucket } };

beforeEach(() => {
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  (window as any).api = { invoke: vi.fn(async (channel: string) => ({ success: true, data:
    channel === 'invoice:list' ? [doc('1', 'Bu Ani'), doc('2', 'Pak Budi')] : channel === 'bill:list' ? [doc('3', 'CV Maju')] : channel === 'aging:get' ? aging : [] })) };
});

describe('BillsPage', () => {
  it('tab pemasok menampilkan tabel tagihan', async () => {
    render(<BillsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Tagihan dari pemasok' }));
    expect(await screen.findByRole('table', { name: 'Daftar tagihan' })).toBeInTheDocument();
    expect(await screen.findByText('CV Maju')).toBeInTheDocument();
  });
  it('pencarian nama pihak menyaring baris', async () => {
    render(<BillsPage />);
    await screen.findByText('Bu Ani');
    await userEvent.type(screen.getByLabelText('Cari'), 'budi');
    expect(screen.queryByText('Bu Ani')).toBeNull();
    expect(screen.getByText('Pak Budi')).toBeInTheDocument();
  });
  it('Tandai Lunas membuka PayModal', async () => {
    render(<BillsPage />);
    await screen.findByText('Bu Ani');
    await userEvent.click(screen.getAllByRole('button', { name: 'Tandai Lunas' })[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
  it('tiap baris punya tombol PDF tanpa tombol Cetak', async () => {
    render(<BillsPage />);
    await screen.findByText('Bu Ani');
    expect(screen.getByRole('button', { name: 'Simpan PDF INV-1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cetak INV-1' })).toBeNull();
  });
});
