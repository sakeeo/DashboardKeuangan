import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { LicenseStore } from '@main/services/license/license-store';

let file: string;
const now = new Date(2026, 10, 4, 10);
beforeEach(() => { file = join(mkdtempSync(join(tmpdir(), 'lic-')), 'license.json'); });

describe('LicenseStore', () => {
  it('berkas tidak ada: memulai trial dan menulis berkas', () => {
    const s = new LicenseStore(file).load(now);
    expect(s).toEqual({ trialStartedAt: now.toISOString(), lastSeen: now.toISOString(), key: null, basicBrandId: null });
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(s);
  });
  it('berkas rusak: null dan tidak ditimpa', () => {
    for (const bad of ['{bukan json', '{"key":null}', '[]']) {
      writeFileSync(file, bad);
      expect(new LicenseStore(file).load(now)).toBeNull();
      expect(readFileSync(file, 'utf8')).toBe(bad);
    }
  });
  it('save lalu load menghasilkan nilai sama, tanpa berkas sementara tersisa', () => {
    const st = new LicenseStore(file);
    const state = { trialStartedAt: now.toISOString(), lastSeen: now.toISOString(), key: 'k', basicBrandId: 'a' };
    st.save(state);
    expect(st.load(now)).toEqual(state);
    expect(existsSync(`${file}.tmp`)).toBe(false);
  });
});
