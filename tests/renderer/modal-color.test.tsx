// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { Modal } from '@renderer/components/shared/Modal';

describe('Modal', () => {
  // Modal dirender di tempat dipanggil. Di sidebar, teks tanpa warna eksplisit mewarisi warna terang sidebar.
  it('menetapkan warna teks sendiri agar tidak mewarisi warna induk', () => {
    render(<aside className="text-side-fg"><Modal open title="Uji" onClose={() => undefined}>Isi</Modal></aside>);
    expect(screen.getByRole('dialog')).toHaveClass('text-fg');
  });
});
