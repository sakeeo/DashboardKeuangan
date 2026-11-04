import type Database from 'better-sqlite3';
import type { Ctx, IsoDate } from '@shared/types';
import { daysBetween } from '@main/utils/date';
import { DOC, type DocKind } from './shared';

export type AgingBucket = 'BELUM_JATUH_TEMPO' | '0-30' | '31-60' | '61-90' | '>90';
export interface AgingRow { docId: string; number: string; partyName: string; dueDate: IsoDate; outstanding: number; daysOverdue: number; bucket: AgingBucket }
export interface AgingReport { asOf: IsoDate; buckets: Record<AgingBucket, { count: number; amount: number }>; rows: AgingRow[]; total: number }
export interface AttentionItem {
  kind: 'INVOICE_OVERDUE' | 'BILL_OVERDUE' | 'BILL_DUE_SOON'; docId: string; number: string; partyName: string;
  dueDate: IsoDate; outstanding: number; daysOverdue: number; daysUntilDue: number;
}

function bucketOf(daysOverdue: number): AgingBucket {
  if (daysOverdue <= 0) return 'BELUM_JATUH_TEMPO';
  if (daysOverdue <= 30) return '0-30';
  if (daysOverdue <= 60) return '31-60';
  if (daysOverdue <= 90) return '61-90';
  return '>90';
}

export class AgingService {
  constructor(private readonly db: Database.Database) {}

  refreshOverdue(ctx: Ctx, today: IsoDate): number {
    return this.db.transaction(() => {
      let changed = 0;
      for (const kind of ['INVOICE', 'BILL'] as DocKind[]) {
        const t = DOC[kind].table;
        changed += this.db.prepare(`UPDATE ${t} SET status = CASE WHEN due_date < ? THEN 'OVERDUE' WHEN paid_amount > 0 THEN 'PARTIALLY_PAID' ELSE 'UNPAID' END
          WHERE business_id = ? AND status IN ('UNPAID','PARTIALLY_PAID','OVERDUE') AND paid_amount < total_amount
          AND status <> CASE WHEN due_date < ? THEN 'OVERDUE' WHEN paid_amount > 0 THEN 'PARTIALLY_PAID' ELSE 'UNPAID' END`).run(today, ctx.businessId, today).changes;
      }
      return changed;
    })();
  }

  private outstanding(ctx: Ctx, kind: DocKind) {
    const c = DOC[kind];
    return this.db.prepare(`SELECT d.id, d.${c.numCol} AS number, p.name AS party_name, d.due_date, d.total_amount - d.paid_amount AS outstanding
      FROM ${c.table} d JOIN parties p ON p.id = d.party_id
      WHERE d.business_id = ? AND d.status <> 'VOID' AND d.total_amount > d.paid_amount`).all(ctx.businessId) as any[];
  }

  getAging(ctx: Ctx, type: DocKind, asOf: IsoDate): AgingReport {
    const buckets: AgingReport['buckets'] = {
      BELUM_JATUH_TEMPO: { count: 0, amount: 0 }, '0-30': { count: 0, amount: 0 }, '31-60': { count: 0, amount: 0 },
      '61-90': { count: 0, amount: 0 }, '>90': { count: 0, amount: 0 }
    };
    const rows = this.outstanding(ctx, type).map((r): AgingRow => {
      const daysOverdue = Math.max(0, daysBetween(r.due_date, asOf));
      return { docId: r.id, number: r.number, partyName: r.party_name, dueDate: r.due_date, outstanding: r.outstanding, daysOverdue, bucket: bucketOf(daysOverdue) };
    }).sort((a, b) => b.daysOverdue - a.daysOverdue || a.dueDate.localeCompare(b.dueDate));
    for (const r of rows) { buckets[r.bucket].count++; buckets[r.bucket].amount += r.outstanding; }
    return { asOf, buckets, rows, total: rows.reduce((s, r) => s + r.outstanding, 0) };
  }

  listAttention(ctx: Ctx, today: IsoDate, dueSoonDays = 7): AttentionItem[] {
    const items: AttentionItem[] = [];
    for (const kind of ['INVOICE', 'BILL'] as DocKind[]) {
      for (const r of this.outstanding(ctx, kind)) {
        const daysOverdue = Math.max(0, daysBetween(r.due_date, today));
        const daysUntilDue = Math.max(0, daysBetween(today, r.due_date));
        const base = { docId: r.id, number: r.number, partyName: r.party_name, dueDate: r.due_date, outstanding: r.outstanding, daysOverdue, daysUntilDue };
        if (daysOverdue > 0) items.push({ ...base, kind: kind === 'INVOICE' ? 'INVOICE_OVERDUE' : 'BILL_OVERDUE' });
        else if (kind === 'BILL' && daysUntilDue <= dueSoonDays) items.push({ ...base, kind: 'BILL_DUE_SOON' });
      }
    }
    return items.sort((a, b) => (b.daysOverdue - a.daysOverdue) || a.dueDate.localeCompare(b.dueDate));
  }
}
