// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { OnboardingPage } from '@renderer/pages/OnboardingPage';

describe('Onboarding: sample data', () => {
  it('tombol Gunakan sample data memanggil IPC lalu menyelesaikan setup', async () => {
    const invoke = vi.fn(async () => ({ success: true, data: { businessName: 'Toko Berkah Sejahtera', transactions: 200 } }));
    (window as any).api = { invoke };
    const onDone = vi.fn();
    render(<OnboardingPage onDone={onDone} />);
    await userEvent.click(screen.getByRole('button', { name: 'Gunakan sample data' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(invoke).toHaveBeenCalledWith('business:loadSampleData', undefined);
  });
});
