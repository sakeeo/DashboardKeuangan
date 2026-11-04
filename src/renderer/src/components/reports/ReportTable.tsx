import type { ExportTable } from '@main/services/export/table';
import { DataTable, type Column } from '@renderer/components/table/DataTable';
import { formatAmountCell } from '@renderer/lib/report-format';
import { ReportHeader } from './ReportHeader';

/** Datar = tanpa baris ber-`kind: 'section'` (tidak berhierarki), sehingga aman diurutkan dan dicari. */
export const isFlatTable = (t: ExportTable): boolean => !t.rows.some((r) => r.kind === 'section');

type Cell = string | number | null;
const fmt = (table: ExportTable, ci: number, v: Cell) => (v === null ? '' : table.columns[ci]?.money && typeof v === 'number' ? formatAmountCell(v) : v);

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
      <ReportHeader header={table.header} title={table.title} periodLabel={table.periodLabel} />
      <div className="min-h-0 flex-1">
        <DataTable caption={table.title} columns={columns} rows={body} rowKey={(r) => String(r.i)} pageSize="fit"
          searchText={(r) => r.cells.map((v) => (v === null ? '' : String(v))).join(' ')} emptyText="Belum ada data untuk periode ini."
          footer={totals.map((t) => t.cells.map((v, ci) => fmt(table, ci, v)))} />
      </div>
    </div>
  );
}

type Row = ExportTable['rows'][number];
/** Buang kelompok (judul + total) yang tidak punya baris rincian dan bernilai nol agar laporan tidak bertele-tele. */
function visibleRows(rows: Row[]): Row[] {
  const out: Row[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].kind !== 'section') { out.push(rows[i]); continue; }
    let j = i + 1;
    while (j < rows.length && rows[j].kind === 'line') j++;
    const hasLines = j > i + 1; const total = rows[j];
    const zero = total?.kind === 'total' && !total.cells.slice(1).some((v) => typeof v === 'number' && v !== 0);
    if (!hasLines && zero) { i = j; continue; }
    out.push(rows[i]);
  }
  return out;
}
const MAJOR_TOTALS = new Set(['Total Aset', 'Total Liabilitas', 'Total Liabilitas + Ekuitas']);
const isResult = (r: Row) => r.kind === 'total' && !!r.formula && (!String(r.cells[0]).startsWith('Total ') || MAJOR_TOTALS.has(String(r.cells[0])));

function HierarchicalReport({ table }: { table: ExportTable }) {
  const rows = visibleRows(table.rows);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ReportHeader header={table.header} title={table.title} periodLabel={table.periodLabel} />
      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-line bg-surface shadow-card">
        <table className="mx-auto w-full max-w-[860px] border-collapse text-sm">
          <caption className="sr-only">{table.title}</caption>
          <thead className="sticky top-0 z-10 bg-surface">
            <tr className="border-b border-line">{table.columns.map((c) => <th key={c.header} scope="col" className={`px-6 py-3 text-xs font-semibold uppercase tracking-wide text-fg-muted ${c.money ? 'w-48 text-right' : 'text-left'}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const result = isResult(r);
              const cls = r.kind === 'section' ? 'border-t border-line bg-surface-2/50 text-xs font-semibold uppercase tracking-wide text-fg-muted'
                : result ? 'border-t border-line bg-surface-2 text-[15px] font-bold'
                : r.kind === 'total' ? 'border-t border-divider font-semibold'
                : 'border-t border-divider text-fg-subtle';
              return (
                <tr key={i} className={cls}>
                  {r.cells.map((v, ci) => {
                    const money = !!table.columns[ci]?.money;
                    const neg = money && typeof v === 'number' && v < 0 && r.kind !== 'section';
                    return <td key={ci} className={`px-6 ${r.kind === 'section' ? 'py-2.5' : 'py-2.5'} ${ci === 0 && r.kind === 'line' ? 'pl-10' : ''} ${money ? 'text-right tabular-nums' : ''} ${neg ? 'text-status-error-fg' : ''}`}>{fmt(table, ci, v)}</td>;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReportTable({ table }: { table: ExportTable }) {
  return isFlatTable(table) ? <FlatReport table={table} /> : <HierarchicalReport table={table} />;
}
