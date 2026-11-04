import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';
import { CreatePartySchema } from '@shared/schemas/party';
import { newId } from '@main/utils/id';

export interface PartyRow {
  id: string; name: string; partyType: 'CUSTOMER' | 'VENDOR' | 'BOTH'; phone: string | null;
  email: string | null; address: string | null; isActive: boolean;
}

const map = (r: any): PartyRow => ({ id: r.id, name: r.name, partyType: r.party_type, phone: r.phone, email: r.email, address: r.address, isActive: r.is_active === 1 });

export class PartyService {
  constructor(private readonly db: Database.Database) {}

  create(ctx: Ctx, raw: z.input<typeof CreatePartySchema>): PartyRow {
    const i = CreatePartySchema.parse(raw);
    const id = newId();
    this.db.prepare('INSERT INTO parties (id, business_id, name, party_type, phone, email, address) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, ctx.businessId, i.name, i.partyType, i.phone ?? null, i.email ?? null, i.address ?? null);
    return this.get(ctx, id);
  }

  private get(ctx: Ctx, id: string): PartyRow {
    const r = this.db.prepare('SELECT * FROM parties WHERE business_id = ? AND id = ?').get(ctx.businessId, id);
    if (!r) throw new AppError('NOT_FOUND', 'Pihak tidak ditemukan', { id });
    return map(r);
  }

  update(ctx: Ctx, id: string, patch: Partial<z.input<typeof CreatePartySchema>>): PartyRow {
    const cur = this.get(ctx, id);
    const next = CreatePartySchema.parse({ name: cur.name, partyType: cur.partyType, phone: cur.phone ?? undefined, email: cur.email ?? undefined, address: cur.address ?? undefined, ...patch });
    this.db.prepare('UPDATE parties SET name = ?, party_type = ?, phone = ?, email = ?, address = ? WHERE business_id = ? AND id = ?')
      .run(next.name, next.partyType, next.phone ?? null, next.email ?? null, next.address ?? null, ctx.businessId, id);
    return this.get(ctx, id);
  }

  list(ctx: Ctx, opts: { role?: 'CUSTOMER' | 'VENDOR'; q?: string; includeInactive?: boolean } = {}): PartyRow[] {
    const where = ['business_id = ?']; const params: unknown[] = [ctx.businessId];
    if (!opts.includeInactive) where.push('is_active = 1');
    if (opts.role) { where.push("party_type IN (?, 'BOTH')"); params.push(opts.role); }
    if (opts.q) { where.push('name LIKE ?'); params.push(`%${opts.q}%`); }
    return this.db.prepare(`SELECT * FROM parties WHERE ${where.join(' AND ')} ORDER BY name`).all(...params).map(map);
  }

  deactivate(ctx: Ctx, id: string): void {
    this.get(ctx, id);
    const open = this.db.prepare(`SELECT 1 FROM invoices WHERE party_id = ? AND status NOT IN ('PAID','VOID') AND paid_amount < total_amount
      UNION SELECT 1 FROM bills WHERE party_id = ? AND status NOT IN ('PAID','VOID') AND paid_amount < total_amount LIMIT 1`).get(id, id);
    if (open) throw new AppError('HAS_OUTSTANDING_BALANCE', 'Masih ada tagihan yang belum lunas');
    this.db.prepare('UPDATE parties SET is_active = 0 WHERE business_id = ? AND id = ?').run(ctx.businessId, id);
  }
}
