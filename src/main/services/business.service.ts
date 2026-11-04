import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx } from '@shared/types';
import { newId } from '@main/utils/id';
import { DEFAULT_COA } from '@main/database/seed/default-coa';
import { DEFAULT_CATEGORIES } from '@main/database/seed/default-categories';

export const SetupBusinessSchema = z.object({
  name: z.string().trim().min(1),
  businessType: z.enum(['RETAIL', 'SERVICE', 'F&B', 'OTHER']),
  address: z.string().optional(),
  phone: z.string().optional(),
  fiscalYearStart: z.number().int().min(1).max(12).default(1),
  ownerUsername: z.string().trim().min(1).default('owner')
});

export interface BusinessProfile {
  id: string; name: string; businessType: string; address: string | null; phone: string | null;
  currency: string; fiscalYearStart: number; isSetupCompleted: boolean;
}

export class BusinessService {
  constructor(private readonly db: Database.Database) {}

  setup(input: z.input<typeof SetupBusinessSchema>): Ctx {
    const data = SetupBusinessSchema.parse(input);
    return this.db.transaction((): Ctx => {
      if (this.db.prepare('SELECT 1 FROM businesses LIMIT 1').get()) {
        throw new AppError('BUSINESS_EXISTS', 'Usaha sudah pernah disiapkan di komputer ini');
      }
      const businessId = newId();
      const userId = newId();
      this.db.prepare(`INSERT INTO businesses (id, name, business_type, address, phone, fiscal_year_start, is_setup_completed)
        VALUES (?, ?, ?, ?, ?, ?, 0)`).run(businessId, data.name, data.businessType, data.address ?? null, data.phone ?? null, data.fiscalYearStart);
      this.db.prepare("INSERT INTO users (id, business_id, username, role) VALUES (?, ?, ?, 'OWNER')").run(userId, businessId, data.ownerUsername);
      const insAcc = this.db.prepare(`INSERT INTO accounts (id, business_id, code, name, account_type, normal_balance, cash_flow_activity, is_system)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      const idByCode = new Map<string, string>();
      for (const c of DEFAULT_COA) {
        const id = newId(); idByCode.set(c.code, id);
        insAcc.run(id, businessId, c.code, c.name, c.type, c.normal, c.cf, c.system ? 1 : 0);
      }
      const insCat = this.db.prepare('INSERT INTO categories (id, business_id, name, type, account_id) VALUES (?, ?, ?, ?, ?)');
      for (const k of DEFAULT_CATEGORIES) insCat.run(newId(), businessId, k.name, k.type, idByCode.get(k.code)!);
      return { businessId, userId };
    })();
  }

  completeSetup(ctx: Ctx): void {
    this.db.prepare('UPDATE businesses SET is_setup_completed = 1 WHERE id = ?').run(ctx.businessId);
  }

  getProfile(): BusinessProfile | null {
    const r = this.db.prepare('SELECT * FROM businesses LIMIT 1').get() as Record<string, any> | undefined;
    if (!r) return null;
    return { id: r.id, name: r.name, businessType: r.business_type, address: r.address, phone: r.phone,
      currency: r.currency, fiscalYearStart: r.fiscal_year_start, isSetupCompleted: r.is_setup_completed === 1 };
  }

  updateProfile(ctx: Ctx, patch: Partial<Pick<BusinessProfile, 'name' | 'address' | 'phone' | 'businessType'>>): BusinessProfile {
    const cur = this.getProfile();
    if (!cur) throw new AppError('NOT_FOUND', 'Usaha belum disiapkan');
    const next = { ...cur, ...patch };
    this.db.prepare("UPDATE businesses SET name=?, business_type=?, address=?, phone=?, updated_at=datetime('now') WHERE id=?")
      .run(next.name, next.businessType, next.address, next.phone, ctx.businessId);
    return this.getProfile()!;
  }
}
