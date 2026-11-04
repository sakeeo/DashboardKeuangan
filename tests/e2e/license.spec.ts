import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import { payload, testKeys } from '../helpers/license';

// Jalankan `npm run build` lebih dulu. Kunci publik uji hanya berlaku pada build belum dikemas.
const keys = testKeys();
const expiredUserData = () => {
  const dir = mkdtempSync(join(tmpdir(), 'kerabat-license-'));
  const old = new Date(Date.now() - 30 * 86_400_000).toISOString();
  writeFileSync(join(dir, 'license.json'), JSON.stringify({ trialStartedAt: old, lastSeen: old, key: null, basicBrandId: null }));
  return dir;
};
const launch = (userData: string) => electron.launch({
  args: ['.', `--user-data-dir=${userData}`],
  env: { ...process.env, KERABAT_TEST_LICENSE_PUBLIC_KEY: keys.publicB64 } as Record<string, string>
});
type Res = { success: boolean; error?: { code: string } };
const invoke = (win: Awaited<ReturnType<Awaited<ReturnType<typeof launch>>['firstWindow']>>, channel: string, input?: unknown) =>
  win.evaluate(([c, i]) => (window as unknown as { api: { invoke(c: unknown, i: unknown): Promise<Res> } }).api.invoke(c, i), [channel, input] as const);

test('trial habis: tulis diblokir, ekspor dan cadangan tidak diblokir, aktivasi membuka tulis', async () => {
  const app = await launch(expiredUserData());
  const win = await app.firstWindow();
  await expect(win.getByLabel('Kunci lisensi')).toBeVisible();

  expect((await invoke(win, 'business:setup', { name: 'Toko E2E', businessType: 'RETAIL' })).error?.code).toBe('READ_ONLY');
  expect((await invoke(win, 'backup:create')).error?.code).not.toBe('READ_ONLY');
  expect((await invoke(win, 'export:report', { report: 'profitLoss', format: 'xlsx' })).error?.code).not.toBe('READ_ONLY');

  await win.getByLabel('Kunci lisensi').fill('kunci-palsu');
  await win.getByRole('button', { name: 'Aktifkan' }).click();
  await expect(win.getByRole('alert')).toContainText('Kunci lisensi tidak valid');

  await win.getByLabel('Kunci lisensi').fill(keys.sign(payload('basic')));
  await win.getByRole('button', { name: 'Aktifkan' }).click();
  await expect(win.getByLabel('Kunci lisensi')).toBeHidden();

  expect((await invoke(win, 'journal:list', {})).error?.code).toBe('PLAN_REQUIRED');
  expect((await invoke(win, 'business:setup', { name: 'Toko E2E', businessType: 'RETAIL' })).error?.code).not.toBe('READ_ONLY');
  await app.close();
});
