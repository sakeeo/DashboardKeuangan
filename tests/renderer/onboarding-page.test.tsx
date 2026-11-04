// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OnboardingPage } from '@renderer/pages/OnboardingPage';

let invoke: ReturnType<typeof vi.fn>;
beforeEach(() => {
  let n = 0;
  invoke = vi.fn(async (channel: string) => {
    const data: Record<string, unknown> = {
      'business:setup': { businessId: 'b' },
      'coa:getAccounts': [{ id: 'acc-2101', code: '2101' }, { id: 'acc-3101', code: '3101' }],
      'financialAccount:create': (() => { n++; return { id: `fa${n}`, accountId: `acc-fa${n}` }; })(),
      'openingBalance:post': { transactionId: 't', journalId: 'j' },
      'business:completeSetup': null
    };
    return { success: true, data: data[channel] };
  });
  (window as any).api = { invoke };
});

describe('OnboardingPage', () => {
  it('menyimpan profil, rekening, saldo awal, lalu menandai setup selesai', async () => {
    const onDone = vi.fn();
    render(<OnboardingPage onDone={onDone} />);
    await userEvent.type(screen.getByLabelText('Nama usaha'), 'Toko Berkah');
    await userEvent.click(screen.getByRole('button', { name: 'Lanjut' }));

    await userEvent.click(screen.getByLabelText('Rekening bank'));
    await userEvent.type(screen.getByLabelText('Nama rekening bank'), 'BCA');
    await userEvent.click(screen.getByRole('button', { name: 'Lanjut' }));

    await userEvent.type(screen.getByLabelText('Uang di Kas di toko'), '5000000');
    await userEvent.type(screen.getByLabelText('Uang di BCA'), '20000000');
    await userEvent.type(screen.getByLabelText(/Utang ke pemasok/), '3000000');
    expect(screen.getByText(/22\.000\.000/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Simpan & Mulai' }));

    expect(await screen.findByText('Usaha Anda siap dipakai')).toBeInTheDocument();
    const channels = invoke.mock.calls.map((c) => c[0]).filter((c) => c !== 'coa:getAccounts' && c !== 'brands:list');
    expect(channels).toEqual(['business:setup', 'financialAccount:create', 'financialAccount:create', 'openingBalance:post', 'business:completeSetup']);
    const opening = invoke.mock.calls.find((c) => c[0] === 'openingBalance:post')![1];
    expect(opening.assets.map((a: { amount: number }) => a.amount)).toEqual([5_000_000, 20_000_000]);
    expect(opening.liabilities).toEqual([{ accountId: 'acc-2101', amount: 3_000_000 }]);
    expect(opening.equity).toEqual([{ accountId: 'acc-3101', amount: 22_000_000 }]);

    await userEvent.click(screen.getByRole('button', { name: 'Mulai pakai' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('tombol Lanjut nonaktif sampai nama usaha diisi', () => {
    render(<OnboardingPage onDone={() => {}} />);
    expect(screen.getByRole('button', { name: 'Lanjut' })).toBeDisabled();
  });
});
