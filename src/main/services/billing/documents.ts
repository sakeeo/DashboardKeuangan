import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate } from '@shared/types';
import { writeAudit } from '@main/utils/audit';
import type { ReversalService } from '../accounting/reversal.service';
import { DOC, type DocKind, type DocStatus } from './shared';

export interface DocRow {
  id: string; number: string; partyId: string; partyName: string; date: IsoDate; dueDate: IsoDate;
  total: number; paid: number; outstanding: number; status: DocStatus;
}
export interface DocDetail extends DocRow {
  notes: string | null; journalId: string | null;
  lines: { itemName: string; quantity: number; unitPrice: number; subtotal: number; accountId: string }[];
}
export interface DocFilter { status?: DocStatus; partyId?: string; from?: IsoDate; to?: IsoDate; q?: string }

const toRow = (kind: DocKind, r: any): DocRow => ({
  id: r.id, number: r[DOC[kind].numCol], partyId: r.party_id, partyName: r.party_name, date: r[DOC[kind].dateCol], dueDate: r.due_date,
  total: r.total_amount, paid: r.paid_amount, outstanding: r.total_amount - r.paid_amount, status: r.status
});

export function getDoc(db: Database.Database, ctx: Ctx, kind: DocKind, id: string): DocDetail {
  const c = DOC[kind];
  const r = db.prepare(`SELECT d.*, p.name AS party_name FROM ${c.table} d JOIN parties p ON p.id = d.party_id WHERE d.business_id = ? AND d.id = ?`).get(ctx.businessId, id) as any;
  if (!r) throw new AppError('NOT_FOUND', 'Dokumen tidak ditemukan', { id });
  const lines = db.prepare(`SELECT item_name, quantity, unit_price, subtotal, ${c.lineAcc} AS acc FROM ${c.lineTable} WHERE ${c.fk} = ? ORDER BY rowid`).all(id) as any[];
  return { ...toRow(kind, r), notes: r.notes, journalId: r.journal_entry_id,
    lines: lines.map((l) => ({ itemName: l.item_name, quantity: l.quantity, unitPrice: l.unit_price, subtotal: l.subtotal, accountId: l.acc })) };
}

export function listDocs(db: Database.Database, ctx: Ctx, kind: DocKind, f: DocFilter = {}): DocRow[] {
  const c = DOC[kind];
  const where = ['d.business_id = ?']; const params: unknown[] = [ctx.businessId];
  if (f.status) { where.push('d.status = ?'); params.push(f.status); }
  if (f.partyId) { where.push('d.party_id = ?'); params.push(f.partyId); }
  if (f.from) { where.push(`d.${c.dateCol} >= ?`); params.push(f.from); }
  if (f.to) { where.push(`d.${c.dateCol} <= ?`); params.push(f.to); }
  if (f.q) { const like = `%${f.q}%`; where.push(`(p.name LIKE ? OR d.${c.numCol} LIKE ?)`); params.push(like, like); }
  return (db.prepare(`SELECT d.*, p.name AS party_name FROM ${c.table} d JOIN parties p ON p.id = d.party_id WHERE ${where.join(' AND ')}
    ORDER BY d.${c.dateCol} DESC, d.${c.numCol} DESC`).all(...params) as any[]).map((r) => toRow(kind, r));
}

export function voidDoc(db: Database.Database, reversal: ReversalService, ctx: Ctx, kind: DocKind, id: string, reason: string, today: IsoDate): void {
  const c = DOC[kind];
  db.transaction(() => {
    const d = db.prepare(`SELECT * FROM ${c.table} WHERE business_id = ? AND id = ?`).get(ctx.businessId, id) as any;
    if (!d) throw new AppError('NOT_FOUND', 'Dokumen tidak ditemukan', { id });
    if (d.status === 'VOID' || d.paid_amount > 0) throw new AppError('INVALID_DOCUMENT_STATE', 'Dokumen tidak dapat dibatalkan (sudah dibatalkan atau sudah ada pembayaran)');
    reversal.reverseJournalEntry(ctx, d.journal_entry_id, reason, today);
    db.prepare(`UPDATE ${c.table} SET status = 'VOID' WHERE id = ?`).run(id);
    writeAudit(db, ctx, 'REVERSE', kind, id, { status: d.status }, { status: 'VOID', reason });
  })();
}
