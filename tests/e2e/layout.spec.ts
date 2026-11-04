import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';

// Bukti piksel nyata: tiap halaman muat satu layar pada dua resolusi dan dua tema (jalankan `npm run build` lebih dulu).
const userData = mkdtempSync(join(tmpdir(), 'umkm-e2e-layout-'));
test.afterAll(() => { try { rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* berkas Chromium masih terkunci di Windows */ } });
test.describe.configure({ mode: 'serial' });

const SIZES = [{ w: 1366, h: 768 }, { w: 1920, h: 1080 }];
const THEMES = ['light', 'dark'] as const;
const PAGES = ['Beranda', 'Uang Masuk & Keluar', 'Tagihan', 'Kas & Rekening', 'Aset & Anggaran', 'Laporan', 'Cadangan Data', 'Pengaturan'];

const launch = (): Promise<ElectronApplication> => electron.launch({ args: ['.', `--user-data-dir=${userData}`] });
let app: ElectronApplication; let win: Page;

const iso = (offsetDays: number) => { const d = new Date(); d.setDate(d.getDate() + offsetDays); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const rpc = async <T = any>(channel: string, payload?: unknown): Promise<T> => {
  const res = await win.evaluate(([c, p]) => (window as any).api.invoke(c, p), [channel, payload] as const);
  if (!res.success) throw new Error(`${channel}: ${res.error?.message}`);
  return res.data as T;
};

async function seed() {
  await rpc('business:setup', { name: 'Toko Berkah Jaya', businessType: 'RETAIL' });
  await rpc('business:updateProfile', { address: 'Jl. Merdeka No. 1, Bandung', phone: '0812-3456-7890', email: 'toko@contoh.id' });
  const kas = await rpc('financialAccount:create', { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' });
  await rpc('financialAccount:create', { name: 'BCA', kind: 'BANK' });
  await rpc('financialAccount:create', { name: 'GoPay', kind: 'EWALLET' });
  await rpc('business:completeSetup');
  const accounts = await rpc<{ id: string; code: string }[]>('coa:getAccounts');
  const acc = (c: string) => accounts.find((a) => a.code === c)!.id;
  const inc = (await rpc<{ id: string; name: string }[]>('category:list', { type: 'INCOME' }))[0];
  const exp = (await rpc<{ id: string; name: string }[]>('category:list', { type: 'EXPENSE' }))[0];
  for (let i = 0; i < 45; i++) {
    const income = i % 3 !== 2;
    await rpc('transaction:create', { type: income ? 'INCOME' : 'EXPENSE', date: iso(-(i % 25)), amount: (income ? 1_200_000 : 250_000) + i * 1_000,
      description: income ? `Penjualan hari ke-${i}` : `Biaya operasional ${i}`, categoryId: income ? inc.id : exp.id, financialAccountId: kas.id, idempotencyKey: `layout-key-${i.toString().padStart(3, '0')}` });
  }
  const cust = await rpc('party:create', { name: 'CV Sejahtera Abadi', partyType: 'CUSTOMER' });
  const vend = await rpc('party:create', { name: 'Toko Grosir Makmur', partyType: 'VENDOR' });
  await rpc('invoice:create', { partyId: cust.id, date: iso(-40), dueDate: iso(-10), lines: [{ revenueAccountId: acc('4101'), itemName: 'Pesanan besar', quantity: 2, unitPrice: 1_400_000 }] });
  await rpc('bill:create', { partyId: vend.id, date: iso(-5), dueDate: iso(3), lines: [{ accountId: acc('5101'), itemName: 'Stok barang', quantity: 10, unitPrice: 90_000 }] });
  for (const [name, cost] of [['Etalase kaca', 6_000_000], ['Mesin kasir', 4_500_000]] as const) {
    const s = await rpc('asset:suggestAccounts', { assetAccountId: acc('1501') });
    await rpc('asset:register', { name, assetAccountId: acc('1501'), depreciationAccountId: s.depreciationAccountId, expenseAccountId: s.expenseAccountId, acquisitionDate: iso(-60), cost, residual: 0, usefulLifeMonths: 24 });
  }
  await rpc('budget:set', { accountId: acc('6301'), periodKey: iso(0).slice(0, 7), amount: 1_000_000 });
}

test.beforeAll(async () => {
  app = await launch(); win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded');
  await seed();
  await win.reload(); await win.waitForLoadState('domcontentloaded');
  await expect(win.getByText('Uang Anda Sekarang')).toBeVisible();
});
test.afterAll(async () => { await app?.close().catch(() => undefined); });

async function measure() {
  return win.evaluate(() => {
    const se = document.scrollingElement!;
    const main = document.querySelector('main');
    const body = document.querySelector('[data-testid="page-body"]');
    return { doc: se.scrollHeight - se.clientHeight, main: main ? main.scrollHeight - main.clientHeight : 0, body: body ? body.scrollHeight - body.clientHeight : 0 };
  });
}

mkdirSync('test-results', { recursive: true });
for (const size of SIZES) for (const theme of THEMES) for (const name of PAGES) {
  test(`tanpa scroll halaman: ${name} @${size.w}x${size.h} ${theme}`, async () => {
    await app.evaluate(({ BrowserWindow }, s) => { BrowserWindow.getAllWindows()[0].setContentSize(s.w, s.h); }, size);
    await win.evaluate((t) => { localStorage.setItem('umkm.theme', t); document.documentElement.dataset.theme = t; }, theme);
    await win.getByRole('button', { name: name, exact: true }).click();
    await win.waitForTimeout(500);
    const m = await measure();
    await win.screenshot({ path: `test-results/layout-${theme}-${size.w}x${size.h}-${name.replace(/[^A-Za-z]/g, '')}.png` });
    expect(m.doc, 'dokumen tidak boleh bergulir').toBeLessThanOrEqual(1);
    expect(m.main, '<main> tidak boleh bergulir').toBeLessThanOrEqual(1);
    if (name !== 'Laporan') expect(m.body, 'area isi halaman tidak boleh bergulir').toBeLessThanOrEqual(1);
  });
}

test('Laporan: tab datar tidak bergulir, tab berhierarki hanya bergulir di dalam kartu', async () => {
  await app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].setContentSize(1366, 768); });
  await win.getByRole('button', { name: 'Laporan', exact: true }).click();
  for (const tab of ['Tagihan ke Pelanggan', 'Anggaran', 'Untung Rugi', 'Posisi Keuangan', 'Arus Uang']) {
    await win.getByRole('button', { name: tab, exact: true }).click();
    await win.waitForTimeout(400);
    const m = await measure();
    expect(m.doc, `${tab}: dokumen`).toBeLessThanOrEqual(1);
    expect(m.main, `${tab}: main`).toBeLessThanOrEqual(1);
    if (['Tagihan ke Pelanggan', 'Anggaran'].includes(tab)) expect(m.body, `${tab}: area isi`).toBeLessThanOrEqual(1);
  }
});

test('warna latar berbeda antara tema terang dan gelap', async () => {
  const bg = async (t: string) => { await win.evaluate((x) => { document.documentElement.dataset.theme = x; }, t); return win.evaluate(() => getComputedStyle(document.body).backgroundColor); };
  expect(await bg('light')).toBe('rgb(248, 250, 252)');
  expect(await bg('dark')).toBe('rgb(11, 17, 32)');
});

test('pilihan tema Gelap tersimpan setelah aplikasi dibuka ulang', async () => {
  await win.evaluate(() => localStorage.setItem('umkm.theme', 'light'));
  await win.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await win.getByRole('button', { name: 'Gelap', exact: true }).click();
  await expect(win.locator('html')).toHaveAttribute('data-theme', 'dark');
  await app.close();
  app = await launch(); win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded');
  await expect(win.locator('html')).toHaveAttribute('data-theme', 'dark');
});
