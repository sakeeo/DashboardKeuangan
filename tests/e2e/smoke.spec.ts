import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';

// Smoke test alur utama pada build nyata (jalankan `npm run build` lebih dulu). Folder data sementara, tidak menyentuh data pengguna.
const userData = mkdtempSync(join(tmpdir(), 'umkm-e2e-'));
test.afterAll(() => { try { rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* berkas bawaan Chromium masih terkunci di Windows; folder sementara akan dibersihkan sistem */ } });

const launch = (): Promise<ElectronApplication> => electron.launch({ args: ['.', `--user-data-dir=${userData}`] });

test('onboarding → catat uang masuk → dashboard → cadangan → buka ulang', async () => {
  const t0 = Date.now();
  let app = await launch();
  let win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded');
  const startMs = Date.now() - t0;
  console.log(`Waktu hingga jendela pertama siap: ${startMs} ms (hanya informasi; peluncuran pertama bisa termasuk unduhan Electron. Target 2500 ms diukur manual di checklist rilis)`);

  // 1. Onboarding
  await win.getByLabel('Nama usaha').fill('Toko E2E');
  await win.getByRole('button', { name: 'Lanjut' }).click();
  await win.getByRole('button', { name: 'Lanjut' }).click();                 // Kas di toko sudah tercentang
  await win.getByLabel('Uang di Kas di toko').fill('5000000');
  await win.getByRole('button', { name: 'Simpan & Mulai' }).click();
  await expect(win.getByText('Usaha Anda siap dipakai')).toBeVisible();
  await win.getByRole('button', { name: 'Mulai pakai' }).click();

  // 2. Dashboard menampilkan uang awal
  await expect(win.getByText('Uang Anda Sekarang')).toBeVisible();
  await expect(win.getByText(/Rp\s5\.000\.000/).first()).toBeVisible();

  // 3. Catat uang masuk
  await win.getByRole('button', { name: /Catat Uang Masuk/ }).click();
  await win.getByLabel('Berapa jumlahnya?').fill('750000');
  await win.getByRole('button', { name: 'Penjualan barang' }).click();
  await win.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(win.getByText(/tersimpan/)).toBeVisible();
  await expect(win.getByLabel('Ringkasan untung').getByText(/Rp\s750\.000/).first()).toBeVisible();

  // 4. Cadangan data
  await win.getByRole('button', { name: /Cadangan Data/ }).click();
  await win.getByRole('button', { name: 'Cadangkan sekarang' }).click();
  await expect(win.getByText('Data berhasil dicadangkan')).toBeVisible();
  const backups = readdirSync(join(userData, 'backups')).filter((n) => /^umkm_backup_.*\.db$/.test(n));
  expect(backups.length).toBeGreaterThanOrEqual(1);

  // 5. Tutup lalu buka ulang: langsung ke Beranda (tanpa onboarding) dan data masih ada
  await app.close();
  app = await launch();
  win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded');
  await expect(win.getByText('Uang Anda Sekarang')).toBeVisible();
  await expect(win.getByLabel('Ringkasan untung').getByText(/Rp\s750\.000/).first()).toBeVisible();
  await app.close();
});
