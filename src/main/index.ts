import { app, BrowserWindow, dialog, ipcMain, Menu } from 'electron';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { currentCtx } from './context';
import { DbHolder } from './database/holder';
import { listMigrations, runMigrations } from './database/migrator';
import { registerAuth } from './ipc/auth.ipc';
import { registerBackup } from './ipc/backup.ipc';
import { registerBilling } from './ipc/billing.ipc';
import { registerBrands } from './ipc/brands.ipc';
import { registerCash } from './ipc/cash.ipc';
import { registerDashboard } from './ipc/dashboard.ipc';
import { registerEquityAssets } from './ipc/equity-assets.ipc';
import { registerLicense } from './ipc/license.ipc';
import { registerReports } from './ipc/reports.ipc';
import { createRouter } from './ipc/router';
import { registerSystem } from './ipc/system.ipc';
import { relaunchApp } from './relaunch';
import { APP_NAME } from '@shared/brand';
import { AuthService } from './services/auth.service';
import { AuthSession } from './services/auth-session';
import { setBusinessNameInFile } from './services/brands/brand-db';
import { BrandRegistry } from './services/brands/brand-registry';
import { createServices } from './services/container';
import { LicenseManager } from './services/license/license-manager';
import { LicenseStore } from './services/license/license-store';
import { LICENSE_PUBLIC_KEY } from './services/license/public-key';
import { electronPrintDeps } from './services/print/electron-print-window';
import { stampNow, todayLocal } from './utils/clock';

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280, height: 800, show: false, autoHideMenuBar: true,
    // Build produksi memakai ikon dari .exe; ikon ini untuk mode pengembangan.
    ...(app.isPackaged ? {} : { icon: join(app.getAppPath(), 'build/icon.png') }),
    webPreferences: {
      devTools: !app.isPackaged,
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false, contextIsolation: true, sandbox: true
    }
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.removeMenu();
  if (app.isPackaged) {
    win.webContents.on('devtools-opened', () => win.webContents.closeDevTools());
    // Blokir pintasan DevTools (F12, Ctrl/Cmd+Shift+I/J/C) pada build produksi.
    win.webContents.on('before-input-event', (e, input) => {
      const k = input.key.toLowerCase();
      if (input.type === 'keyDown' && (k === 'f12' || ((input.control || input.meta) && input.shift && ['i', 'j', 'c'].includes(k)))) e.preventDefault();
    });
    win.webContents.on('context-menu', (e) => e.preventDefault());
  }
  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(join(__dirname, '../renderer/index.html'));
}

// Keep the existing data directory so renaming the app does not hide user data.
// Tes e2e memakai --user-data-dir sendiri, jadi jangan ditimpa.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', join(app.getPath('appData'), 'Kerabat Finance'));

function restartApp(): void {
  relaunchApp({
    devServerUrl: process.env['ELECTRON_RENDERER_URL'],
    notifyDevRestart: () => { dialog.showMessageBoxSync({ type: 'info', title: APP_NAME, message: 'Perubahan tersimpan. Jalankan ulang npm run dev untuk melanjutkan.' }); },
    relaunch: () => app.relaunch(),
    exit: () => app.exit(0)
  });
}

// Satu instans saja: SQLite memakai satu koneksi tulis.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on('second-instance', () => {
  const win = BrowserWindow.getAllWindows()[0];
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});

app.whenReady().then(() => {
  if (!gotLock) return;
  Menu.setApplicationMenu(null);
  const registry = new BrandRegistry(app.getPath('userData'));
  const brand = registry.active();
  const holder = new DbHolder(registry.dbFile(brand));
  const db = holder.db;
  runMigrations(db);
  const backupDir = registry.backupDir(brand);
  const auth = new AuthService(db);
  const session = new AuthSession();
  // Penggantian kunci publik hanya untuk E2E pada build belum dikemas. Build rilis selalu memakai konstanta.
  const testPublicKey = app.isPackaged ? undefined : process.env['KERABAT_TEST_LICENSE_PUBLIC_KEY'];
  const license = new LicenseManager({
    store: new LicenseStore(join(app.getPath('userData'), 'license.json')),
    publicKey: testPublicKey ?? LICENSE_PUBLIC_KEY,
    activeBrandId: brand.id,
    brandIds: () => registry.list().map((b) => b.id),
    now: () => new Date()
  });
  const register = createRouter({ handle: (channel, fn) => ipcMain.handle(channel, fn as never) }, {
    isLocked: () => { const c = currentCtx(db); return !!c && auth.isEnabled(c) && !session.unlocked; },
    openPrefixes: ['auth:', 'system:', 'brands:list', 'brands:switch', 'license:']
  }, { check: (channel, payload) => license.check(channel, payload) });
  const services = createServices(db);
  registerAuth(register, db, session, auth);
  registerSystem(register, db);
  registerLicense(register, license);
  registerBrands(register, registry, {
    currentName: () => services.business.getHeader()?.name,
    setBusinessName: (file, name, isActive) => {
      if (!isActive) { setBusinessNameInFile(file, name); return; }
      const c = currentCtx(db);
      if (c) services.business.updateProfile(c, { name });
    },
    relaunch: () => { holder.close(); restartApp(); }
  });
  registerCash(register, services, db);
  registerBilling(register, services, db, {
    ...electronPrintDeps(),
    showSaveDialog: async (defaultName) => {
      const r = await dialog.showSaveDialog({ defaultPath: defaultName, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
      return r.canceled ? undefined : r.filePath;
    },
    writeFile: (path, data) => writeFile(path, data)
  });
  registerEquityAssets(register, services, db);
  registerDashboard(register, services, db);
  registerReports(register, services, db, {
    showSaveDialog: async (defaultName, ext) => {
      const r = await dialog.showSaveDialog({ defaultPath: defaultName, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
      return r.canceled ? undefined : r.filePath;
    },
    writeFile: (path, data) => writeFile(path, data)
  });
  const { auto } = registerBackup(register, () => db, {
    holder, backupDir, appMaxVersion: listMigrations().at(-1)?.version ?? 0,
    showOpenDialog: async () => {
      const r = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'Cadangan database', extensions: ['db'] }] });
      return r.canceled ? undefined : r.filePaths[0];
    },
    relaunch: () => restartApp()
  });

  // Cadangan senyap maksimal sekali per hari saat aplikasi ditutup (BACKUP_AND_RECOVERY skenario C).
  let quitting = false;
  app.on('before-quit', (event) => {
    if (quitting) return;
    quitting = true; event.preventDefault();
    const ctx = currentCtx(db);
    const run = ctx ? auto.runIfDue(ctx, todayLocal(), stampNow()) : Promise.resolve('SKIPPED');
    const timeout = new Promise((resolve) => setTimeout(resolve, 10_000));
    void Promise.race([run, timeout]).catch(() => undefined).finally(() => { holder.close(); app.quit(); });
  });

  createWindow();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
