// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGlobalShortcuts } from '@renderer/hooks/useGlobalShortcuts';
import { NAV_ITEMS, useNav } from '@renderer/stores/nav';
import * as quick from '@renderer/lib/quick-entry';

function Harness() { useGlobalShortcuts(); return null; }
beforeEach(() => { useNav.setState({ page: 'dashboard' }); vi.restoreAllMocks(); });

describe('useGlobalShortcuts', () => {
  it('F2 dan F3 membuka catat uang masuk/keluar', () => {
    const spy = vi.spyOn(quick, 'openQuickEntry').mockImplementation(() => {});
    render(<Harness />);
    fireEvent.keyDown(document, { key: 'F2' }); fireEvent.keyDown(document, { key: 'F3' });
    expect(spy.mock.calls).toEqual([['in'], ['out']]);
  });
  it('Alt+3 pindah ke menu ketiga; Alt+9 diabaikan', () => {
    render(<Harness />);
    fireEvent.keyDown(document, { key: '3', altKey: true });
    expect(useNav.getState().page).toBe(NAV_ITEMS[2].id);
    fireEvent.keyDown(document, { key: '9', altKey: true });
    expect(useNav.getState().page).toBe(NAV_ITEMS[2].id);
  });
});
