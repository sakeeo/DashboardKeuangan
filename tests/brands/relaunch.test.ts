import { describe, expect, it, vi } from 'vitest';
import { relaunchApp } from '@main/relaunch';

const deps = (devServerUrl?: string) => ({ devServerUrl, notifyDevRestart: vi.fn(), relaunch: vi.fn(), exit: vi.fn() });

describe('relaunchApp', () => {
  it('build biasa: memulai ulang lalu keluar', () => {
    const d = deps();
    relaunchApp(d);
    expect(d.relaunch).toHaveBeenCalledOnce();
    expect(d.notifyDevRestart).not.toHaveBeenCalled();
    expect(d.exit).toHaveBeenCalledOnce();
  });
  it('dev server: tidak relaunch karena server ikut berhenti saat Electron keluar', () => {
    const d = deps('http://localhost:5173');
    relaunchApp(d);
    expect(d.relaunch).not.toHaveBeenCalled();
    expect(d.notifyDevRestart).toHaveBeenCalledOnce();
    expect(d.exit).toHaveBeenCalledOnce();
  });
});
