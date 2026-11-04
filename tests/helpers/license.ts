import { generateKeyPairSync, sign } from 'node:crypto';

export function testKeys() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    publicB64: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
    sign(payload: object): string {
      const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
      return `${body}.${sign(null, Buffer.from(body), privateKey).toString('base64url')}`;
    }
  };
}

export const payload = (plan: 'basic' | 'advance', issuedTo = 'Toko Uji') => ({ plan, issuedTo, issuedAt: '2026-11-04', id: 'lic-1' });
