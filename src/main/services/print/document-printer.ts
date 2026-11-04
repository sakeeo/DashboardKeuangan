/** Window tersembunyi untuk membuat PDF; implementasi asli ada di electron-print-window.ts. */
export interface PrintWindow {
  loadHtml(html: string): Promise<void>;
  printToPdf(): Promise<Buffer>;
  close(): void;
}
export interface PrintWindowDeps { createWindow(): PrintWindow }

async function withWindow<T>(deps: PrintWindowDeps, html: string, run: (w: PrintWindow) => Promise<T>): Promise<T> {
  const w = deps.createWindow();
  try { await w.loadHtml(html); return await run(w); } finally { w.close(); }
}

export const renderPdf = (deps: PrintWindowDeps, html: string): Promise<Buffer> => withWindow(deps, html, (w) => w.printToPdf());
