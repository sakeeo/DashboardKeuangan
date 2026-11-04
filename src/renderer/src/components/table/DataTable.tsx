import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFitRows } from '@renderer/hooks/useFitRows';
import { Skeleton } from '@renderer/components/shared/Skeleton';
import { applyTable } from '@renderer/lib/table-model';

export const ROW_H = 40;
export const CHROME_H = 88;
const TOOLBAR_H = 56;

type Sort = { key: string; dir: 'asc' | 'desc' };
export interface Column<T> {
  key: string; header: string; align?: 'left' | 'right'; width?: string; sortable?: boolean;
  sortValue?: (r: T) => string | number; cell: (r: T) => ReactNode;
}
export interface DataTableProps<T> {
  caption: string; columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string;
  mode?: 'client' | 'server'; searchText?: (r: T) => string; defaultSort?: Sort;
  pageSize?: number | 'fit'; emptyText: string; toolbar?: ReactNode;
  /** Baris footer tetap (mis. total) di bawah tabel; satu array sel per baris, sejajar dengan `columns`. */
  footer?: ReactNode[][];
  /** Menampilkan baris skeleton dan `aria-busy` selama data dimuat. */
  loading?: boolean;
  /** Tombol ajakan (CTA) di bawah teks kosong, mis. "Catat uang masuk pertama". */
  emptyAction?: ReactNode;
  server?: { total: number; page: number; sort?: Sort; search: string; onChange(q: { page: number; pageSize: number; sort?: Sort; search: string }): void };
}

export function DataTable<T>(p: DataTableProps<T>) {
  const isServer = p.mode === 'server';
  const fit = useFitRows(ROW_H, CHROME_H + (p.toolbar || p.searchText || isServer ? TOOLBAR_H : 0) + (p.footer?.length ?? 0) * ROW_H);
  const pageSize = p.pageSize === 'fit' ? fit.rows : p.pageSize ?? 10;
  const [lPage, setLPage] = useState(0);
  const [lSort, setLSort] = useState<Sort | undefined>(p.defaultSort);
  const [search, setSearch] = useState(p.server?.search ?? '');
  const sort = isServer ? p.server!.sort : lSort;
  const pageIdx = isServer ? p.server!.page : lPage;
  const latest = useRef(p); latest.current = p;

  const emit = (q: { page: number; sort?: Sort; search: string }) => latest.current.server?.onChange({ ...q, pageSize });

  useEffect(() => { if (isServer) emit({ page: latest.current.server!.page, sort: latest.current.server!.sort, search }); }, [pageSize]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = useRef(true);
  useEffect(() => {
    if (!isServer) return;
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => emit({ page: 0, sort: latest.current.server!.sort, search }), 250);
    return () => clearTimeout(t);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const client = useMemo(() => (isServer ? null : applyTable(p.rows, {
    search, searchText: p.searchText, sort, page: pageIdx, pageSize,
    sortValue: (k, r) => p.columns.find((c) => c.key === k)?.sortValue?.(r) ?? ''
  })), [isServer, p.rows, p.searchText, p.columns, search, sort, pageIdx, pageSize]);

  const shown = client ? client.rows : p.rows;
  const total = client ? client.total : p.server!.total;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = client ? client.page : Math.min(pageIdx, pageCount - 1);
  const start = total === 0 ? 0 : page * pageSize + 1;
  const end = page * pageSize + shown.length;

  function changeSort(key: string) {
    const dir = sort?.key === key && sort.dir === 'asc' ? 'desc' : 'asc';
    if (isServer) emit({ page: 0, sort: { key, dir }, search }); else { setLSort({ key, dir }); setLPage(0); }
  }
  function goto(n: number) { if (isServer) emit({ page: n, sort, search }); else setLPage(n); }
  function onSearch(v: string) { setSearch(v); if (!isServer) setLPage(0); }

  const showSearch = !!p.searchText || isServer;
  const btn = 'min-h-[36px] rounded-md border border-line bg-surface px-3 text-sm font-semibold hover:border-fg disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div ref={fit.ref} className="flex h-full min-h-[360px] flex-col rounded-xl border border-line bg-surface shadow-card">
      {(showSearch || p.toolbar) && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-divider px-4 py-3">
          {showSearch ? <input aria-label="Cari" placeholder="Cari…" value={search} onChange={(e) => onSearch(e.target.value)}
            className="min-h-[40px] w-64 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-fg" /> : <span />}
          {p.toolbar}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <table aria-busy={p.loading ? 'true' : undefined} className="w-full table-fixed text-sm">
          <caption className="sr-only">{p.caption}</caption>
          <thead className="sticky top-0 z-10">
            <tr className="h-10 bg-surface-2 text-left">
              {p.columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th key={c.key} scope="col" style={c.width ? { width: c.width } : undefined}
                    aria-sort={c.sortable ? (active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                    className={`px-4 font-semibold ${c.align === 'right' ? 'text-right' : ''}`}>
                    {c.sortable
                      ? <button type="button" onClick={() => changeSort(c.key)} className="inline-flex items-center gap-1 hover:text-fg">{c.header}<span aria-hidden="true" className="text-fg-muted">{active ? (sort!.dir === 'asc' ? '↑' : '↓') : '↕'}</span></button>
                      : c.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {p.loading && Array.from({ length: pageSize }, (_, i) => (
              <tr key={`sk${i}`} data-testid="skeleton-row" className="h-10 border-t border-divider">
                {p.columns.map((c) => <td key={c.key} className="px-4"><Skeleton /></td>)}
              </tr>
            ))}
            {!p.loading && shown.length === 0 && (
              <tr><td colSpan={p.columns.length} className="px-4 py-8 text-center text-fg-muted">
                {search.trim() ? `Tidak ada hasil untuk “${search.trim()}”.` : <><span className="block">{p.emptyText}</span>{p.emptyAction && <span className="mt-3 inline-block">{p.emptyAction}</span>}</>}
              </td></tr>
            )}
            {!p.loading && shown.map((r) => (
              <tr key={p.rowKey(r)} className="h-10 border-t border-divider">
                {p.columns.map((c) => {
                  const v = c.cell(r);
                  return (
                    <td key={c.key} title={typeof v === 'string' || typeof v === 'number' ? String(v) : undefined}
                      className={`truncate px-4 ${c.align === 'right' ? 'text-right font-semibold tabular-nums' : ''}`}>{v}</td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {p.footer && p.footer.length > 0 && (
        <table data-testid="report-footer" className="w-full shrink-0 table-fixed border-t border-line bg-surface-2 text-sm font-semibold">
          <tbody>
            {p.footer.map((cells, i) => (
              <tr key={i} className="h-10">
                {p.columns.map((c, ci) => (
                  <td key={c.key} style={c.width && i === 0 ? { width: c.width } : undefined}
                    className={`truncate px-4 ${c.align === 'right' ? 'text-right font-semibold tabular-nums' : ''}`}>{cells[ci]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-t border-divider px-4 text-sm text-fg-muted">
        <span>Menampilkan {start}–{end} dari {total}</span>
        <div className="flex items-center gap-3">
          <button type="button" className={btn} disabled={page <= 0} onClick={() => goto(page - 1)}>Sebelumnya</button>
          <span>Halaman {page + 1} dari {pageCount}</span>
          <button type="button" className={btn} disabled={page >= pageCount - 1} onClick={() => goto(page + 1)}>Berikutnya</button>
        </div>
      </div>
    </div>
  );
}
