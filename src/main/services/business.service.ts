import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { BusinessHeader, Ctx } from '@shared/types';
import { MAX_LOGO_BYTES, SetupBusinessSchema, UpdateProfileSchema } from '@shared/schemas/business';
import { newId } from '@main/utils/id';
import { DEFAULT_COA } from '@main/database/seed/default-coa';
import { DEFAULT_CATEGORIES } from '@main/database/seed/default-categories';

export { SetupBusinessSchema, UpdateProfileSchema };

export interface BusinessProfile {
  id: string; name: string; businessType: string; address: string | null; phone: string | null;
  email: string | null; logoDataUrl: string | null;
  currency: string; fiscalYearStart: number; isSetupCompleted: boolean;
}

const LOGO_RE = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/;
const MAGIC: Record<string, number[]> = { png: [0x89, 0x50, 0x4e, 0x47], jpeg: [0xff, 0xd8, 0xff] };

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
    return { id: r.id, name: r.name, businessType: r.business_type, address: r.address, phone: r.phone, email: r.email ?? null, logoDataUrl: r.logo_data ?? null,
      currency: r.currency, fiscalYearStart: r.fiscal_year_start, isSetupCompleted: r.is_setup_completed === 1 };
  }

  updateProfile(ctx: Ctx, patch: z.input<typeof UpdateProfileSchema>): BusinessProfile {
    const cur = this.getProfile();
    if (!cur) throw new AppError('NOT_FOUND', 'Usaha belum disiapkan');
    const p = UpdateProfileSchema.parse(patch);
    const blank = (v: string | null | undefined, old: string | null) => (v === undefined ? old : v === '' || v === null ? null : v);
    this.db.prepare("UPDATE businesses SET name=?, business_type=?, address=?, phone=?, email=?, updated_at=datetime('now') WHERE id=?")
      .run(p.name ?? cur.name, p.businessType ?? cur.businessType, blank(p.address, cur.address), blank(p.phone, cur.phone), blank(p.email, cur.email), ctx.businessId);
    return this.getProfile()!;
  }

  setLogo(ctx: Ctx, dataUrl: string | null): BusinessProfile {
    if (dataUrl !== null) {
      const m = LOGO_RE.exec(dataUrl);
      if (!m) throw new AppError('VALIDATION_ERROR', 'Logo harus berupa gambar PNG atau JPEG');
      const bytes = Buffer.from(m[2], 'base64');
      if (bytes.length > MAX_LOGO_BYTES) throw new AppError('VALIDATION_ERROR', 'Ukuran logo maksimal 300 KB');
      if (!MAGIC[m[1]].every((b, i) => bytes[i] === b)) throw new AppError('VALIDATION_ERROR', 'Isi file tidak sesuai tipe gambar');
    }
    this.db.prepare("UPDATE businesses SET logo_data=?, updated_at=datetime('now') WHERE id=?").run(dataUrl, ctx.businessId);
    return this.getProfile()!;
  }

  getHeader(): BusinessHeader | null {
    const p = this.getProfile();
    return p ? { name: p.name, address: p.address, phone: p.phone, email: p.email, logoDataUrl: p.logoDataUrl } : null;
  }
}
