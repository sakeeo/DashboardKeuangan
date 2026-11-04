// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { OnboardingPage } from '@renderer/pages/OnboardingPage';

const mock = (name: string) => { (window as any).api = { invoke: vi.fn(async (c: string) => ({ success: true, data: c === 'brands:list' ? [{ id: 'a', name, active: true, missing: false }] : null })) }; };

describe('Onboarding: isi awal nama dari brand aktif', () => {
  it('nama brand dari modal Tambah usaha mengisi kolom nama', async () => {
    mock('Kopi Senja');
    render(<OnboardingPage onDone={() => {}} />);
    await waitFor(() => expect(screen.getByLabelText('Nama usaha')).toHaveValue('Kopi Senja'));
  });
  it('nama bawaan "Usaha Saya" tidak diisikan', async () => {
    mock('Usaha Saya');
    render(<OnboardingPage onDone={() => {}} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByLabelText('Nama usaha')).toHaveValue('');
  });
});
