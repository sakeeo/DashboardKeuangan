// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SidebarNavigation as Sidebar } from '@renderer/components/layout/SidebarNavigation';
import { defaultCollapsed, useSidebar } from '@renderer/stores/sidebar';

beforeEach(() => {
  localStorage.clear(); useSidebar.setState({ collapsed: false });
  (window as any).api = { invoke: vi.fn(async () => ({ success: true, data: [] })) };
});

describe('sidebar', () => {
  it('defaultCollapsed: di bawah 1440 px ringkas', () => {
    expect(defaultCollapsed(1280)).toBe(true);
    expect(defaultCollapsed(1440)).toBe(false);
  });
  it('Kecilkan menu: mode ikon saja, tombol tetap bernama, pilihan tersimpan', async () => {
    const { container } = render(<Sidebar />);
    await userEvent.click(screen.getByRole('button', { name: 'Kecilkan menu' }));
    expect(container.querySelector('aside')).toHaveAttribute('data-collapsed', 'true');
    expect(screen.getByRole('button', { name: 'Beranda' })).toHaveAttribute('title', 'Beranda');
    expect(localStorage.getItem('kerabat.sidebar')).toBe('collapsed');
  });
  it('Perluas menu mengembalikan lebar penuh', async () => {
    useSidebar.setState({ collapsed: true });
    const { container } = render(<Sidebar />);
    await userEvent.click(screen.getByRole('button', { name: 'Perluas menu' }));
    expect(container.querySelector('aside')).toHaveAttribute('data-collapsed', 'false');
    expect(localStorage.getItem('kerabat.sidebar')).toBe('expanded');
  });
});
