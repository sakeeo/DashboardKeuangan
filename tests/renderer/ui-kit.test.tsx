// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { formatThousands, parseAmount } from '@renderer/lib/amount-input';
import { CurrencyInput } from '@renderer/components/shared/CurrencyInput';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';

describe('amount-input', () => {
  it('memformat ribuan dan mengurai angka', () => {
    expect(formatThousands('1500000')).toBe('1.500.000');
    expect(formatThousands('abc')).toBe('');
    expect(parseAmount('1.500.000')).toBe(1_500_000);
  });
});
describe('CurrencyInput', () => {
  it('mengetik 1500000 menampilkan 1.500.000 dan memanggil onChange dengan angka', async () => {
    const onChange = vi.fn();
    render(<CurrencyInput label="Berapa jumlahnya?" value={0} onChange={onChange} />);
    const input = screen.getByLabelText('Berapa jumlahnya?');
    await userEvent.type(input, '1500000');
    expect(input).toHaveValue('1.500.000');
    expect(onChange).toHaveBeenLastCalledWith(1_500_000);
  });
  it('menampilkan pesan error dengan role alert', () => {
    render(<CurrencyInput label="Jumlah" value={0} onChange={() => {}} error="Isi jumlah uang lebih dari 0." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Isi jumlah uang lebih dari 0.');
  });
});
describe('ChipGroup', () => {
  it('menandai pilihan dengan aria-pressed dan memanggil onChange', async () => {
    const onChange = vi.fn();
    render(<ChipGroup ariaLabel="Untuk apa?" items={[{ value: 'a', label: 'Satu' }, { value: 'b', label: 'Dua' }]} value="a" onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Satu' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Dua' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});
