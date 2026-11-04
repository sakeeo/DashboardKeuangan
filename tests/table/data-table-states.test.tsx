// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { DataTable, type Column } from '@renderer/components/table/DataTable';

interface R { id: string }
const columns: Column<R>[] = [{ key: 'id', header: 'ID', cell: (r) => r.id }];
const base = { caption: 'Uji', columns, rowKey: (r: R) => r.id, emptyText: 'Kosong.' };

describe('DataTable states', () => {
  it('loading: aria-busy dan baris skeleton sebanyak pageSize', () => {
    render(<DataTable {...base} rows={[]} pageSize={5} loading />);
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByTestId('skeleton-row')).toHaveLength(5);
  });
  it('kosong dengan emptyAction menampilkan tombol aksi', () => {
    render(<DataTable {...base} rows={[]} pageSize={5} emptyAction={<button type="button">Tambah pertama</button>} />);
    expect(screen.getByText('Kosong.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tambah pertama' })).toBeInTheDocument();
  });
});
