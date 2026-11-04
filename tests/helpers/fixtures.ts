import type Database from 'better-sqlite3';
import { FinancialAccountService } from '@main/services/financial-account.service';
import type { Ctx } from '@shared/types';

export function makeCashBank(db: Database.Database, ctx: Ctx): { kasToko: string; bank: string; ewallet: string } {
  const svc = new FinancialAccountService(db);
  return {
    kasToko: svc.create(ctx, { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' }).id,
    bank: svc.create(ctx, { name: 'BCA', kind: 'BANK', existingAccountCode: '1201' }).id,
    ewallet: svc.create(ctx, { name: 'GoPay', kind: 'EWALLET', existingAccountCode: '1203' }).id
  };
}

export function categoryId(db: Database.Database, ctx: Ctx, name: string): string {
  return db.prepare('SELECT id FROM categories WHERE business_id = ? AND name = ?').pluck().get(ctx.businessId, name) as string;
}
