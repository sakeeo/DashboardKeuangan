import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { registerLicense } from '@main/ipc/license.ipc';
import { createRouter, type Registrar } from '@main/ipc/router';
import { LicenseManager } from '@main/services/license/license-manager';
import { LicenseStore } from '@main/services/license/license-store';
import { payload, testKeys } from '../helpers/license';

describe('license IPC', () => {
  it('status lalu aktivasi', async () => {
    const k = testKeys();
    const license = new LicenseManager({ store: new LicenseStore(join(mkdtempSync(join(tmpdir(), 'lic-')), 'license.json')), publicKey: k.publicB64, activeBrandId: 'a', brandIds: () => ['a'], now: () => new Date(2026, 10, 1) });
    const handlers = new Map<string, (e: unknown, p: unknown) => Promise<any>>();
    const registrar: Registrar = { handle: (c, fn) => { handlers.set(c, fn as never); } };
    registerLicense(createRouter(registrar, undefined, { check: (c, p) => license.check(c, p) }), license);
    expect((await handlers.get('license:status')!({}, undefined)).data).toMatchObject({ plan: 'trial', trialDaysLeft: 14 });
    expect((await handlers.get('license:activate')!({}, { key: k.sign(payload('advance')) })).data).toMatchObject({ plan: 'advance' });
    expect(await handlers.get('license:activate')!({}, { key: 'rusak' })).toMatchObject({ success: false, error: { code: 'LICENSE_INVALID' } });
  });
});
