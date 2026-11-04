import type { ExportTable } from '@main/services/export/table';
import { formatAmountCell } from '@renderer/lib/report-format';

export function ReportTable({ table }: { table: ExportTable }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-border bg-surface">
      <table className="w-full border-collapse text-[14px]">
        <caption className="px-5 pb-1 pt-4 text-left"><b className="font-headline text-lg">{table.title}</b><span className="block text-[13px] text-slate-secondary">{table.periodLabel}</span></caption>
        <thead>
          <tr className="bg-background">{table.columns.map((c) => <th key={c.header} scope="col" className={`px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.5px] text-slate-secondary ${c.money ? 'text-right' : 'text-left'}`}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i} className={`border-t border-slate-divider ${r.kind === 'section' ? 'bg-background font-semibold' : r.kind === 'total' ? 'font-semibold' : ''}`}>
              {r.cells.map((v, ci) => {
                const money = table.columns[ci]?.money && typeof v === 'number';
                return <td key={ci} className={`px-5 py-2.5 ${table.columns[ci]?.money ? 'text-right font-mono' : ''}`}>{v === null ? '' : money ? formatAmountCell(v as number) : v}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
