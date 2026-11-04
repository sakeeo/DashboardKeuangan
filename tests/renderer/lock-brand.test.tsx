// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { LockScreen } from '@renderer/pages/LockScreen';

const mock = (brands: unknown) => {
  const invoke = vi.fn(async (c: string) => ({ success: true, data: c === 'brands:list' ? brands : null }));
  (window as any).api = { invoke }; return invoke;
};

describe('LockScreen: ganti usaha', () => {
  it('menampilkan pilihan brand lain dan memanggil brands:switch', async () => {
    const invoke = mock([
      { id: 'a', name: 'Toko A', active: true, missing: false },
      { id: 'b', name: 'Toko B', active: false, missing: false },
      { id: 'c', name: 'Toko C', active: false, missing: true }
    ]);
    render(<LockScreen onUnlocked={() => {}} />);
    const select = await screen.findByLabelText('Ganti usaha');
    expect(screen.queryByRole('option', { name: 'Toko C' })).toBeNull();
    await userEvent.selectOptions(select, 'b');
    expect(invoke).toHaveBeenCalledWith('brands:switch', { id: 'b' });
  });
  it('satu brand saja: tanpa pilihan', async () => {
    mock([{ id: 'a', name: 'Toko A', active: true, missing: false }]);
    render(<LockScreen onUnlocked={() => {}} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByLabelText('Ganti usaha')).toBeNull();
  });
});
