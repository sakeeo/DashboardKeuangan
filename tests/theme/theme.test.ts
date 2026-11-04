// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme, loadThemePref, resolveTheme } from '@renderer/theme/theme';

beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute('data-theme'); });

describe('theme', () => {
  it('resolveTheme: system mengikuti preferensi OS, selain itu tetap', () => {
    expect(resolveTheme('system', true)).toBe('dark'); expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark'); expect(resolveTheme('light', true)).toBe('light');
  });
  it('loadThemePref: bawaan system; nilai tidak valid diabaikan', () => {
    expect(loadThemePref()).toBe('system');
    localStorage.setItem('kerabat.theme', 'dark'); expect(loadThemePref()).toBe('dark');
    localStorage.setItem('kerabat.theme', 'ungu'); expect(loadThemePref()).toBe('system');
  });
  it('applyTheme menulis data-theme, menyimpan pilihan, dan mengembalikan tema efektif', () => {
    expect(applyTheme('dark')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('kerabat.theme')).toBe('dark');
    expect(applyTheme('light')).toBe('light'); expect(document.documentElement.dataset.theme).toBe('light');
  });
});
