// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it } from 'vitest';
import { agingToTable, profitLossToTable } from '@main/services/export/report-tables';
import { isFlatTable, ReportTable } from '@renderer/components/reports/ReportTable';

const aging = agingToTable({ type: 'INVOICE', asOf: '2026-11-30', total: 3_000_000, buckets: {} as any,
  rows: [{ partyName: 'Bu Ani', number: 'INV-1', dueDate: '2026-11-01', outstanding: 1_000_000, daysOverdue: 29 }, { partyName: 'Pak Budi', number: 'INV-2', dueDate: '2026-12-01', outstanding: 2_000_000, daysOverdue: 0 }] } as any, 'Tagihan ke Pelanggan', 'Toko Uji');
const pl = profitLossToTable({ from: '2026-11-01', to: '2026-11-30', revenue: { lines: [{ accountId: 'a', code: '4101', name: 'Penjualan', amount: 5_000_000 }], total: 5_000_000 },
  cogs: { lines: [], total: 0 }, opex: { lines: [], total: 0 }, otherIncome: { lines: [], total: 0 }, otherExpense: { lines: [], total: 0 },
  grossProfit: 5_000_000, operatingProfit: 5_000_000, netProfit: 5_000_000 } as any, 'Toko Uji');

beforeEach(() => { (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });

describe('ReportTable', () => {
  it('isFlatTable: laporan berhierarki false, aging true', () => {
    expect(isFlatTable(pl)).toBe(false);
    expect(isFlatTable(aging)).toBe(true);
  });
  it('tabel datar: header dapat diurutkan, ada Cari, total di footer', () => {
    render(<ReportTable table={aging} />);
    expect(screen.getByLabelText('Cari')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')[0]).toHaveAttribute('aria-sort');
    expect(screen.getByTestId('report-footer')).toHaveTextContent('Total');
  });
  it('tabel berhierarki: tanpa Cari dan tanpa pengurutan', () => {
    render(<ReportTable table={pl} />);
    expect(screen.queryByLabelText('Cari')).toBeNull();
    const table = screen.getByRole('table');
    expect(within(table).queryAllByRole('button')).toHaveLength(0);
  });
});
