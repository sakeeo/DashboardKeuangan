// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '@renderer/components/shared/ErrorBoundary';

let broken = true;
function Bomb() { if (broken) throw new Error('meledak'); return <p>Konten pulih</p>; }

beforeEach(() => { broken = true; vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

describe('ErrorBoundary', () => {
  it('menampilkan kartu galat dan tombol muat ulang', () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByText('Terjadi kesalahan pada halaman ini')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Muat ulang halaman' })).toBeInTheDocument();
  });
  it('tombol mengatur ulang boundary sehingga konten kembali', async () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    broken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Muat ulang halaman' }));
    expect(screen.getByText('Konten pulih')).toBeInTheDocument();
  });
});
