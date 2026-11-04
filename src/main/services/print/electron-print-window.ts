import { BrowserWindow } from 'electron';
import type { PrintWindow, PrintWindowDeps } from './document-printer';

/** Adaptor BrowserWindow tersembunyi: tanpa Node, tanpa JavaScript, sandbox aktif. */
export function electronPrintDeps(): PrintWindowDeps {
  return {
    createWindow: (): PrintWindow => {
      const w = new BrowserWindow({
        show: false,
        webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true, javascript: false }
      });
      return {
        loadHtml: (html) => w.loadURL(`data:text/html;charset=utf-8;base64,${Buffer.from(html, 'utf8').toString('base64')}`),
        printToPdf: () => w.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true }),
        print: () => new Promise<boolean>((resolve, reject) => {
          w.webContents.print({ silent: false, printBackground: true }, (ok, reason) => {
            if (ok) resolve(true);
            else if (reason === 'cancelled') resolve(false);
            else reject(new Error(reason || 'Pencetakan gagal'));
          });
        }),
        close: () => { if (!w.isDestroyed()) w.destroy(); }
      };
    }
  };
}
