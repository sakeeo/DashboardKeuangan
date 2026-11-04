// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataTable, type Column } from '@renderer/components/table/DataTable';

interface R { id: string; name: string; amount: number }
const data: R[] = Array.from({ length: 25 }, (_, i) => ({ id: `r${i}`, name: i % 5 === 0 ? `Bu Ani ${i}` : `Pak Budi ${i}`, amount: ((i * 7919) % 1000) + 1 }));
const columns: Column<R>[] = [
  { key: 'name', header: 'Nama', sortable: true, sortValue: (r) => r.name, cell: (r) => r.name },
  { key: 'amount', header: 'Jumlah', sortable: true, align: 'right', sortValue: (r) => r.amount, cell: (r) => String(r.amount) }
];
const base = { caption: 'Daftar uji', columns, rowKey: (r: R) => r.id, searchText: (r: R) => r.name, emptyText: 'Belum ada data.' };
const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row');

afterEach(() => { vi.useRealTimers(); });

describe('DataTable klien', () => {
  it('paginasi 10 per halaman dengan tombol di tepi nonaktif', async () => {
    render(<DataTable {...base} rows={data} pageSize={10} />);
    expect(bodyRows()).toHaveLength(10);
    expect(screen.getByText('Menampilkan 1–10 dari 25')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sebelumnya' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    expect(screen.getByText('Menampilkan 11–20 dari 25')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    expect(screen.getByText('Menampilkan 21–25 dari 25')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Berikutnya' })).toBeDisabled();
    expect(screen.getByText('Halaman 3 dari 3')).toBeInTheDocument();
  });
  it('klik header mengurutkan asc lalu desc', async () => {
    render(<DataTable {...base} rows={data} pageSize={25} />);
    const amounts = data.map((r) => r.amount);
    await userEvent.click(screen.getByRole('button', { name: 'Jumlah' }));
    expect(screen.getByRole('columnheader', { name: /Jumlah/ })).toHaveAttribute('aria-sort', 'ascending');
    expect(within(bodyRows()[0]).getAllByRole('cell')[1]).toHaveTextContent(String(Math.min(...amounts)));
    await userEvent.click(screen.getByRole('button', { name: 'Jumlah' }));
    expect(screen.getByRole('columnheader', { name: /Jumlah/ })).toHaveAttribute('aria-sort', 'descending');
    expect(within(bodyRows()[0]).getAllByRole('cell')[1]).toHaveTextContent(String(Math.max(...amounts)));
  });
  it('pencarian menyaring dan menampilkan pesan bila kosong', async () => {
    render(<DataTable {...base} rows={data} pageSize={10} />);
    await userEvent.type(screen.getByLabelText('Cari'), 'bu ani');
    expect(bodyRows()).toHaveLength(5);
    expect(screen.getByText('Menampilkan 1–5 dari 5')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Cari'));
    await userEvent.type(screen.getByLabelText('Cari'), 'zzz');
    expect(screen.getByText('Tidak ada hasil untuk “zzz”.')).toBeInTheDocument();
  });
  it('mencari mengembalikan ke halaman pertama', async () => {
    render(<DataTable {...base} rows={data} pageSize={10} />);
    await userEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    await userEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    await userEvent.type(screen.getByLabelText('Cari'), 'pak');
    expect(screen.getByText('Halaman 1 dari 2')).toBeInTheDocument();
  });
  it('data kosong menampilkan emptyText dan pager nonaktif', () => {
    render(<DataTable {...base} rows={[]} pageSize={10} />);
    expect(screen.getByText('Belum ada data.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Berikutnya' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sebelumnya' })).toBeDisabled();
  });
  it('aksesibilitas: tabel bernama dan columnheader', () => {
    render(<DataTable {...base} rows={data} pageSize={10} />);
    expect(screen.getByRole('table', { name: 'Daftar uji' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
  });
});

describe('DataTable server', () => {
  const page1 = data.slice(0, 10);
  const server = (onChange: any) => ({ total: 95, page: 0, search: '', onChange });
  it('tidak menyortir/memotong rows; pager memanggil onChange', async () => {
    const onChange = vi.fn();
    render(<DataTable {...base} mode="server" rows={page1} pageSize={10} server={server(onChange)} />);
    expect(screen.getByText('Menampilkan 1–10 dari 95')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(10);
    await userEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
    expect(bodyRows()).toHaveLength(10);
    expect(within(bodyRows()[0]).getAllByRole('cell')[0]).toHaveTextContent(page1[0].name);
  });
  it('klik header mengirim sort asc', async () => {
    const onChange = vi.fn();
    render(<DataTable {...base} mode="server" rows={page1} pageSize={10} server={server(onChange)} />);
    await userEvent.click(screen.getByRole('button', { name: 'Nama' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ sort: { key: 'name', dir: 'asc' }, page: 0 }));
  });
  it('pencarian di-debounce 250 ms', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<DataTable {...base} mode="server" rows={page1} pageSize={10} server={server(onChange)} />);
    onChange.mockClear();
    fireEvent.change(screen.getByLabelText('Cari'), { target: { value: 'budi' } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(260); });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ search: 'budi', page: 0 }));
  });
});
