// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemePicker } from '@renderer/components/settings/ThemePicker';
import { useTheme } from '@renderer/theme/theme';

beforeEach(() => { localStorage.clear(); useTheme.setState({ pref: 'system', resolved: 'light' }); });

describe('ThemePicker', () => {
  it('menampilkan tiga pilihan dan menerapkan tema gelap', () => {
    render(<ThemePicker />);
    expect(screen.getByRole('group', { name: 'Tema tampilan' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ikuti perangkat' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Terang' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Gelap' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('kerabat.theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Gelap' }).getAttribute('aria-pressed')).toBe('true');
  });
});
