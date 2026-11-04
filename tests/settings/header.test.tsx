// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { Header } from '@renderer/components/layout/Header';

const mock = (data: unknown) => { (window as any).api = { invoke: vi.fn(async () => ({ success: true, data })) }; };

describe('Header', () => {
  it('menampilkan nama dan logo usaha', async () => {
    mock({ name: 'Toko Berkah', logoDataUrl: 'data:image/png;base64,AAA' });
    render(<Header />);
    expect(await screen.findByText('Toko Berkah')).toBeInTheDocument();
    expect(screen.getByAltText('Logo usaha')).toHaveAttribute('src', 'data:image/png;base64,AAA');
  });
  it('tanpa logo: nama dan inisial, tanpa gambar', async () => {
    mock({ name: 'Toko Berkah', logoDataUrl: null });
    render(<Header />);
    expect(await screen.findByText('Toko Berkah')).toBeInTheDocument();
    expect(screen.queryByAltText('Logo usaha')).toBeNull();
    expect(screen.getByText('T')).toBeInTheDocument();
  });
});
