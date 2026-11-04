import type { BusinessHeader } from '@shared/types';
/** Bentuk tabel generik yang dipakai bersama oleh ekspor Excel dan PDF. */
export interface TableRow {
  key?: string;
  cells: (string | number | null)[];
  kind?: 'section' | 'line' | 'total';
  /** expr memakai {key} → alamat sel kolom `col` pada baris ber-key itu, mis. '{rev}-{cogs}'. */
  formula?: { col: number; expr: string };
}
export interface ExportColumn { header: string; width?: number; money?: boolean }
export interface ExportTable {
  title: string; header: BusinessHeader; periodLabel: string; columns: ExportColumn[]; rows: TableRow[];
}
