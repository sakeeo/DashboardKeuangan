import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import { openDatabase } from './database/connection';
import { runMigrations } from './database/migrator';
import { registerBilling } from './ipc/billing.ipc';
import { registerCash } from './ipc/cash.ipc';
import { registerDashboard } from './ipc/dashboard.ipc';
import { registerEquityAssets } from './ipc/equity-assets.ipc';
import { registerReports } from './ipc/reports.ipc';
import { createRouter } from './ipc/router';
import { registerSystem } from './ipc/system.ipc';
import { createServices } from './services/container';

let db: Database.Database;

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280, height: 800, show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false, contextIsolation: true, sandbox: true
    }
  });
  win.once('ready-to-show', () => win.show());
  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(() => {
  db = openDatabase(join(app.getPath('userData'), 'umkm_finance.db'));
  runMigrations(db);
  const register = createRouter({ handle: (channel, fn) => ipcMain.handle(channel, fn as never) });
  const services = createServices(db);
  registerSystem(register, db);
  registerCash(register, services, db);
  registerBilling(register, services, db);
  registerEquityAssets(register, services, db);
  registerDashboard(register, services, db);
  registerReports(register, services, db, {
    showSaveDialog: async (defaultName, ext) => {
      const r = await dialog.showSaveDialog({ defaultPath: defaultName, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
      return r.canceled ? undefined : r.filePath;
    },
    writeFile: (path, data) => writeFile(path, data)
  });
  createWindow();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
