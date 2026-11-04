import type Database from 'better-sqlite3';
import type { IsoDate } from '@shared/types';

export function nextNumber(
  db: Database.Database,
  table: 'transactions' | 'journal_entries' | 'invoices' | 'bills',
  column: 'transaction_number' | 'journal_number' | 'invoice_number' | 'bill_number',
  businessId: string, prefix: string, date: IsoDate
): string {
  const ym = date.slice(0, 7).replace('-', '');
  const head = `${prefix}-${ym}-`;
  const row = db.prepare(
    `SELECT MAX(CAST(substr(${column}, length(?) + 1) AS INTEGER)) AS n FROM ${table} WHERE business_id = ? AND ${column} LIKE ?`
  ).get(head, businessId, `${head}%`) as { n: number | null };
  return `${head}${String((row.n ?? 0) + 1).padStart(4, '0')}`;
}
