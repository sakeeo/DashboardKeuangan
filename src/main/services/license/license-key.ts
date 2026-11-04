import { createPublicKey, verify } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '@shared/errors';

const schema = z.object({ plan: z.enum(['basic', 'advance']), issuedTo: z.string().min(1), issuedAt: z.string().min(1), id: z.string().min(1) });
export type LicensePayload = z.infer<typeof schema>;

/** Format `base64url(payload).base64url(signature)`. Tanda tangan mencakup teks segmen payload. */
export function verifyLicenseKey(key: string, publicKeyB64: string): LicensePayload {
  const fail = () => new AppError('LICENSE_INVALID', 'Kunci lisensi tidak valid');
  const parts = key.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) throw fail();
  const [body, sig] = parts as [string, string];
  const publicKey = createPublicKey({ key: Buffer.from(publicKeyB64, 'base64'), format: 'der', type: 'spki' });
  let ok = false;
  try { ok = verify(null, Buffer.from(body), publicKey, Buffer.from(sig, 'base64url')); } catch { throw fail(); }
  if (!ok) throw fail();
  try { return schema.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))); } catch { throw fail(); }
}
