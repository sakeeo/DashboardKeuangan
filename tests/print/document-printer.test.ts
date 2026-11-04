import { describe, expect, it } from 'vitest';
import { renderPdf, sendToPrinter, type PrintWindow, type PrintWindowDeps } from '@main/services/print/document-printer';

function fake(over: Partial<PrintWindow> = {}) {
  const log: string[] = []; let loaded = ''; let created = 0;
  const deps: PrintWindowDeps = {
    createWindow: () => {
      created += 1;
      return {
        loadHtml: async (h) => { log.push('load'); loaded = h; },
        printToPdf: async () => { log.push('pdf'); return Buffer.from('%PDF'); },
        print: async () => { log.push('print'); return true; },
        close: () => { log.push('close'); },
        ...over
      };
    }
  };
  return { deps, log, loaded: () => loaded, created: () => created };
}

describe('document-printer', () => {
  it('renderPdf memuat HTML, membuat PDF, lalu menutup window', async () => {
    const f = fake();
    expect((await renderPdf(f.deps, '<p>x</p>')).toString()).toBe('%PDF');
    expect(f.loaded()).toBe('<p>x</p>');
    expect(f.log).toEqual(['load', 'pdf', 'close']);
  });
  it('sendToPrinter mengembalikan true bila terkirim dan false bila dibatalkan', async () => {
    expect(await sendToPrinter(fake().deps, 'h')).toBe(true);
    expect(await sendToPrinter(fake({ print: async () => false }).deps, 'h')).toBe(false);
  });
  it('window selalu ditutup saat pencetakan gagal', async () => {
    const f = fake({ printToPdf: async () => { throw new Error('gagal'); } });
    await expect(renderPdf(f.deps, 'h')).rejects.toThrow('gagal');
    expect(f.log.at(-1)).toBe('close');
  });
  it('window ditutup saat pemuatan HTML gagal', async () => {
    const f = fake({ loadHtml: async () => { throw new Error('muat gagal'); } });
    await expect(sendToPrinter(f.deps, 'h')).rejects.toThrow('muat gagal');
    expect(f.log).toEqual(['close']);
  });
});
