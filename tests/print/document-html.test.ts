import { describe, expect, it } from 'vitest';
import type { DocDetail } from '@main/services/billing/documents';
import { documentFileName, esc, formatDateId, renderDocumentHtml } from '@main/services/print/document-html';
import { formatIDR } from '@shared/money';
import type { BusinessHeader } from '@shared/types';

const header = (over: Partial<BusinessHeader> = {}): BusinessHeader =>
  ({ name: 'Toko Berkah', address: 'Jl. Melati 5', phone: '0812', email: 'toko@example.com', logoDataUrl: null, ...over });

const detail = (over: Partial<DocDetail> = {}): DocDetail => ({
  id: '1', number: 'INV-0001', partyId: 'p1', partyName: 'CV Maju', date: '2026-11-04', dueDate: '2026-11-18',
  total: 3_500_000, paid: 1_000_000, outstanding: 2_500_000, status: 'PARTIALLY_PAID', notes: null, journalId: 'j1',
  lines: [
    { itemName: 'Kursi', quantity: 2, unitPrice: 1_500_000, subtotal: 3_000_000, accountId: 'a' },
    { itemName: 'Ongkir', quantity: 1, unitPrice: 500_000, subtotal: 500_000, accountId: 'a' }
  ],
  ...over
});

describe('renderDocumentHtml', () => {
  it('memuat judul, nomor, pihak, kop, item, dan total', () => {
    const html = renderDocumentHtml('INVOICE', detail(), header());
    for (const t of ['Invoice', 'INV-0001', 'CV Maju', 'Toko Berkah', 'Jl. Melati 5', 'Kursi', 'Ongkir', '4 Nov 2026', '18 Nov 2026', 'Ditagihkan kepada'])
      expect(html).toContain(t);
    for (const n of [3_500_000, 1_000_000, 2_500_000, 1_500_000]) expect(html).toContain(formatIDR(n));
  });

  it('tagihan pemasok memakai judul dan label sendiri', () => {
    const html = renderDocumentHtml('BILL', detail({ number: 'BIL-0001' }), header());
    expect(html).toContain('Tagihan Pemasok');
    expect(html).toContain('Dari pemasok');
    expect(html).not.toContain('Ditagihkan kepada');
  });

  it('meng-escape teks dari data', () => {
    const html = renderDocumentHtml('INVOICE', detail({ partyName: '<script>alert(1)</script>', notes: 'a & "b"' }), header({ name: 'Toko <b>' }));
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('a &amp; &quot;b&quot;');
    expect(html).toContain('Toko &lt;b&gt;');
  });

  it('tanda LUNAS dan BATAL hanya untuk status terkait', () => {
    expect(renderDocumentHtml('INVOICE', detail({ status: 'PAID', paid: 3_500_000, outstanding: 0 }), header())).toContain('LUNAS');
    expect(renderDocumentHtml('INVOICE', detail({ status: 'VOID' }), header())).toContain('BATAL');
    const open = renderDocumentHtml('INVOICE', detail(), header());
    expect(open).not.toContain('LUNAS');
    expect(open).not.toContain('BATAL');
  });

  it('logo valid dipakai, logo tidak valid dilewati', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    expect(renderDocumentHtml('INVOICE', detail(), header({ logoDataUrl: png }))).toContain(`<img class="logo" src="${png}"`);
    expect(renderDocumentHtml('INVOICE', detail(), header({ logoDataUrl: 'data:text/html;base64,PHNjcmlwdD4=' }))).not.toContain('<img');
    expect(renderDocumentHtml('INVOICE', detail(), header())).not.toContain('<img');
  });

  it('catatan hanya tampil bila ada', () => {
    expect(renderDocumentHtml('INVOICE', detail({ notes: 'Transfer ke BCA' }), header())).toContain('Transfer ke BCA');
    expect(renderDocumentHtml('INVOICE', detail({ notes: null }), header())).not.toContain('Catatan');
  });
});

describe('helper', () => {
  it('formatDateId', () => { expect(formatDateId('2026-11-04')).toBe('4 Nov 2026'); expect(formatDateId('2026-05-31')).toBe('31 Mei 2026'); });
  it('esc', () => { expect(esc(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'); });
  it('documentFileName membersihkan karakter berbahaya', () => {
    expect(documentFileName('INVOICE', 'INV-0001')).toBe('Invoice-INV-0001.pdf');
    expect(documentFileName('BILL', 'BIL/2026:01')).toBe('Tagihan-BIL_2026_01.pdf');
  });
});
