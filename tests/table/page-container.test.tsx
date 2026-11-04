// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageContainer } from '@renderer/components/layout/PageContainer';

describe('PageContainer', () => {
  it('fit: area isi tetap bisa di-scroll', () => {
    render(<PageContainer title="Uji" fit><p>isi</p></PageContainer>);
    expect(screen.getByTestId('page-body').className).toContain('overflow-y-auto');
  });
  it('tanpa fit: area isi overflow-y-auto', () => {
    render(<PageContainer title="Uji"><p>isi</p></PageContainer>);
    expect(screen.getByTestId('page-body').className).toContain('overflow-y-auto');
  });
  it('actions sejajar judul dalam satu kontainer', () => {
    render(<PageContainer title="Uji" actions={<button type="button">Aksi</button>}><p>isi</p></PageContainer>);
    expect(screen.getByRole('heading', { name: 'Uji' }).parentElement!.parentElement).toBe(screen.getByRole('button', { name: 'Aksi' }).parentElement);
  });
});
