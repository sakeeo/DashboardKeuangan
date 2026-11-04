import { describe, expect, it } from 'vitest';
import { verifyLicenseKey } from '@main/services/license/license-key';
import { payload, testKeys } from '../helpers/license';

const k = testKeys();
const invalid = (fn: () => unknown) => expect(fn).toThrowError(expect.objectContaining({ code: 'LICENSE_INVALID' }));

describe('verifyLicenseKey', () => {
  it('menerima kunci valid dan mengabaikan spasi di tepi', () => {
    expect(verifyLicenseKey(`  ${k.sign(payload('advance'))}\n`, k.publicB64)).toEqual(payload('advance'));
  });
  it('menolak tanda tangan dari pasangan kunci lain', () => {
    invalid(() => verifyLicenseKey(testKeys().sign(payload('advance')), k.publicB64));
  });
  it('menolak payload yang diubah', () => {
    const [, sig] = k.sign(payload('basic')).split('.');
    const forged = Buffer.from(JSON.stringify(payload('advance'))).toString('base64url');
    invalid(() => verifyLicenseKey(`${forged}.${sig}`, k.publicB64));
  });
  it('menolak format rusak', () => {
    for (const bad of ['', 'abc', 'a.b.c', '!!!.???']) invalid(() => verifyLicenseKey(bad, k.publicB64));
  });
  it('menolak payload bertanda tangan valid dengan plan tak dikenal', () => {
    invalid(() => verifyLicenseKey(k.sign({ ...payload('basic'), plan: 'gold' }), k.publicB64));
  });
});
