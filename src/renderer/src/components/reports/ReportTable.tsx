import type { ExportTable } from '@main/services/export/table';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { formatAmountCell } from '@renderer/lib/report-format';

/** Datar = tanpa baris ber-`kind: 'section'` (tidak berhierarki), sehingga aman diurutkan dan dicari. */
export const isFlatTable = (t: ExportTable): boolean => !t.rows.some((r) => r.kind === 'section');

type Cell = string | number | null;
const fmt = (table: ExportTable, ci: number, v: Cell) => (v === null ? '' : table.columns[ci]?.money && typeof v === 'number' ? formatAmountCell(v) : v);

function Heading({ table }: { table: ExportTable }) {
  return <div className="mb-2 shrink-0"><b className="font-headline text-lg">{table.title}</b><span className="ml-3 text-[13px] text-fg-muted">{table.periodLabel}</span></div>;
}

function FlatReport({ table }: { table: ExportTable }) {
  const body = table.rows.filter((r) => r.kind !== 'total').map((r, i) => ({ i, cells: r.cells }));
  const totals = table.rows.filter((r) => r.kind === 'total');
  const columns: Column<{ i: number; cells: Cell[] }>[] = table.columns.map((c, ci) => ({
    key: `c${ci}`, header: c.header, sortable: true, align: c.money ? 'right' : 'left',
    sortValue: (r) => { const v = r.cells[ci]; return v === null ? '' : v; },
    cell: (r) => fmt(table, ci, r.cells[ci])
  }));
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Heading table={table} />
      <div className="min-h-0 flex-1">
        <DataTable caption={table.title} columns={columns} rows={body} rowKey={(r) => String(r.i)} pageSize="fit"
          searchText={(r) => r.cells.map((v) => (v === null ? '' : String(v))).join(' ')} emptyText="Belum ada data untuk periode ini."
          footer={totals.map((t) => t.cells.map((v, ci) => fmt(table, ci, v)))} />
      </div>
    </div>
  );
}

function HierarchicalReport({ table }: { table: ExportTable }) {
  return (
    <div className="flex h-full min-h-0 flex-col rounded-lg border border-line bg-surface">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <table className="w-full border-collapse text-[14px]">
          <caption className="px-5 pb-1 pt-3 text-left"><b className="font-headline text-lg">{table.title}</b><span className="block text-[13px] text-fg-muted">{table.periodLabel}</span></caption>
          <thead className="sticky top-0 bg-background">
            <tr>{table.columns.map((c) => <th key={c.header} scope="col" className={`px-5 py-2 text-xs font-semibold uppercase tracking-[0.5px] text-fg-muted ${c.money ? 'text-right' : 'text-left'}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={i} className={`border-t border-divider ${r.kind === 'section' ? 'bg-background font-semibold' : r.kind === 'total' ? 'font-semibold' : ''}`}>
                {r.cells.map((v, ci) => <td key={ci} className={`px-5 py-1.5 ${table.columns[ci]?.money ? 'text-right font-mono' : ''}`}>{fmt(table, ci, v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReportTable({ table }: { table: ExportTable }) {
  return isFlatTable(table) ? <FlatReport table={table} /> : <HierarchicalReport table={table} />;
}
