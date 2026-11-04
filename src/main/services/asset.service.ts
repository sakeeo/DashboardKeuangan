import type Database from 'better-sqlite3';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate, JournalLineInput } from '@shared/types';
import { DisposeAssetSchema, RegisterAssetSchema } from '@shared/schemas/asset';
import { newId } from '@main/utils/id';
import { writeAudit } from '@main/utils/audit';
import { monthRange } from '@main/utils/date';
import { AccountService } from './accounting/account.service';
import { AccountingEngine } from './accounting/engine.service';
import { PeriodService } from './accounting/period.service';
import { FinancialAccountService } from './financial-account.service';

export function monthlyDepreciation(cost: number, residual: number, lifeMonths: number, monthIndex: number): number {
  if (monthIndex < 0 || monthIndex >= lifeMonths) return 0;
  const depreciable = cost - residual;
  const base = Math.floor(depreciable / lifeMonths);
  return monthIndex === lifeMonths - 1 ? depreciable - base * (lifeMonths - 1) : base;
}

export interface AssetRow {
  id: string; name: string; acquisitionDate: IsoDate; cost: number; residual: number; usefulLifeMonths: number;
  accumulated: number; bookValue: number; status: 'ACTIVE' | 'FULLY_DEPRECIATED' | 'DISPOSED';
}

const monthsBetween = (acqDate: IsoDate, periodKey: string): number => {
  const [y1, m1] = acqDate.split('-').map(Number); const [y2, m2] = periodKey.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
};
const nextMonth = (key: string): string => {
  const [y, m] = key.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};
const prevMonth = (key: string): string => {
  const [y, m] = key.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

const SUGGEST: Record<string, [string, string]> = { '1501': ['1502', '6501'], '1503': ['1504', '6501'] };

export class AssetService {
  private readonly accounts: AccountService;
  private readonly periods: PeriodService;
  private readonly financial: FinancialAccountService;

  constructor(private readonly db: Database.Database, private readonly engine: AccountingEngine = new AccountingEngine(db)) {
    this.accounts = new AccountService(db);
    this.periods = new PeriodService(db);
    this.financial = new FinancialAccountService(db);
  }

  suggestAccounts(ctx: Ctx, assetAccountId: string): { depreciationAccountId: string | null; expenseAccountId: string | null } {
    const acc = this.accounts.list(ctx).find((a) => a.id === assetAccountId);
    const pair = acc ? SUGGEST[acc.code] : undefined;
    if (!pair) return { depreciationAccountId: null, expenseAccountId: null };
    return { depreciationAccountId: this.accounts.getByCode(ctx, pair[0]).id, expenseAccountId: this.accounts.getByCode(ctx, pair[1]).id };
  }

  register(ctx: Ctx, raw: z.input<typeof RegisterAssetSchema>): AssetRow {
    const i = RegisterAssetSchema.parse(raw);
    if (i.residual >= i.cost) throw new AppError('VALIDATION_ERROR', 'Nilai sisa harus lebih kecil dari harga beli');
    const all = this.accounts.list(ctx);
    const find = (id: string) => all.find((a) => a.id === id);
    const a = find(i.assetAccountId); const d = find(i.depreciationAccountId); const e = find(i.expenseAccountId);
    if (a?.type !== 'ASSET') throw new AppError('VALIDATION_ERROR', 'Akun aset harus bertipe aset');
    if (d?.type !== 'ASSET' || d.normal !== 'CREDIT') throw new AppError('VALIDATION_ERROR', 'Akun akumulasi penyusutan harus akun aset bersaldo kredit');
    if (e?.type !== 'EXPENSE') throw new AppError('VALIDATION_ERROR', 'Akun beban penyusutan harus bertipe beban');
    const id = newId();
    this.db.prepare(`INSERT INTO assets (id, business_id, asset_name, asset_account_id, depreciation_account_id, expense_account_id, acquisition_date, acquisition_cost, residual_value, useful_life_months)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, ctx.businessId, i.name, i.assetAccountId, i.depreciationAccountId, i.expenseAccountId, i.acquisitionDate, i.cost, i.residual, i.usefulLifeMonths);
    writeAudit(this.db, ctx, 'CREATE', 'ASSET', id, undefined, { name: i.name, cost: i.cost });
    return this.list(ctx).find((r) => r.id === id)!;
  }

  list(ctx: Ctx): AssetRow[] {
    const rows = this.db.prepare(`SELECT a.*, COALESCE((SELECT SUM(amount) FROM depreciation_records WHERE asset_id = a.id), 0) AS acc
      FROM assets a WHERE a.business_id = ? ORDER BY a.acquisition_date, a.rowid`).all(ctx.businessId) as any[];
    return rows.map((r) => ({ id: r.id, name: r.asset_name, acquisitionDate: r.acquisition_date, cost: r.acquisition_cost, residual: r.residual_value,
      usefulLifeMonths: r.useful_life_months, accumulated: r.acc, bookValue: r.acquisition_cost - r.acc, status: r.status }));
  }

  runDepreciation(ctx: Ctx, periodKey: string): { posted: number; skippedLocked: boolean } {
    return this.db.transaction(() => {
      const assets = this.db.prepare("SELECT * FROM assets WHERE business_id = ? AND status = 'ACTIVE'").all(ctx.businessId) as any[];
      const hasRecord = this.db.prepare('SELECT 1 FROM depreciation_records WHERE asset_id = ? AND period_key = ?');
      const due = assets.filter((a) => {
        const idx = monthsBetween(a.acquisition_date, periodKey);
        return idx >= 0 && idx < a.useful_life_months && !hasRecord.get(a.id, periodKey);
      });
      if (due.length === 0) return { posted: 0, skippedLocked: false };
      const { end } = monthRange(periodKey);
      if (this.periods.isLocked(ctx, end)) return { posted: 0, skippedLocked: true };
      let posted = 0;
      for (const a of due) {
        const idx = monthsBetween(a.acquisition_date, periodKey);
        const amount = monthlyDepreciation(a.acquisition_cost, a.residual_value, a.useful_life_months, idx);
        if (amount <= 0) continue;
        const j = this.engine.post(
          { businessId: ctx.businessId, date: end, description: `Penyusutan ${a.asset_name} ${periodKey}`, sourceModule: 'DEPRECIATION', createdBy: ctx.userId },
          [{ accountId: a.expense_account_id, debit: amount, credit: 0 }, { accountId: a.depreciation_account_id, debit: 0, credit: amount }]);
        this.db.prepare('INSERT INTO depreciation_records (id, asset_id, period_key, amount, journal_entry_id) VALUES (?, ?, ?, ?, ?)').run(newId(), a.id, periodKey, amount, j.id);
        if (idx === a.useful_life_months - 1) this.db.prepare("UPDATE assets SET status = 'FULLY_DEPRECIATED' WHERE id = ?").run(a.id);
        posted++;
      }
      return { posted, skippedLocked: false };
    })();
  }

  runDepreciationUpTo(ctx: Ctx, periodKey: string): { posted: number; skippedLockedPeriods: string[] } {
    const first = this.db.prepare("SELECT MIN(acquisition_date) FROM assets WHERE business_id = ? AND status = 'ACTIVE'").pluck().get(ctx.businessId) as string | null;
    if (!first) return { posted: 0, skippedLockedPeriods: [] };
    let posted = 0; const skipped: string[] = [];
    for (let key = first.slice(0, 7); key <= periodKey; key = nextMonth(key)) {
      const r = this.runDepreciation(ctx, key);
      posted += r.posted;
      if (r.skippedLocked) skipped.push(key);
    }
    return { posted, skippedLockedPeriods: skipped };
  }

  dispose(ctx: Ctx, raw: z.input<typeof DisposeAssetSchema>): { journalId: string; gainOrLoss: number } {
    const i = DisposeAssetSchema.parse(raw);
    return this.db.transaction(() => {
      const asset = this.db.prepare('SELECT * FROM assets WHERE business_id = ? AND id = ?').get(ctx.businessId, i.assetId) as any;
      if (!asset) throw new AppError('NOT_FOUND', 'Aset tidak ditemukan');
      if (asset.status === 'DISPOSED') throw new AppError('INVALID_DOCUMENT_STATE', 'Aset sudah dilepas');
      if (i.proceeds > 0 && !i.financialAccountId) throw new AppError('VALIDATION_ERROR', 'Pilih rekening penerima hasil penjualan');

      this.runDepreciationUpTo(ctx, prevMonth(i.date.slice(0, 7)));
      const acc = this.db.prepare('SELECT COALESCE(SUM(amount), 0) FROM depreciation_records WHERE asset_id = ?').pluck().get(asset.id) as number;
      const book = asset.acquisition_cost - acc;
      const lines: JournalLineInput[] = [];
      if (i.proceeds > 0) lines.push({ accountId: this.financial.getById(ctx, i.financialAccountId!).accountId, debit: i.proceeds, credit: 0 });
      if (acc > 0) lines.push({ accountId: asset.depreciation_account_id, debit: acc, credit: 0 });
      if (book > i.proceeds) lines.push({ accountId: this.accounts.getByCode(ctx, '8201').id, debit: book - i.proceeds, credit: 0 });
      lines.push({ accountId: asset.asset_account_id, debit: 0, credit: asset.acquisition_cost });
      if (i.proceeds > book) lines.push({ accountId: this.accounts.getByCode(ctx, '7201').id, debit: 0, credit: i.proceeds - book });
      const j = this.engine.post(
        { businessId: ctx.businessId, date: i.date, description: `Pelepasan aset ${asset.asset_name}`, sourceModule: 'DEPRECIATION', createdBy: ctx.userId }, lines);
      this.db.prepare("UPDATE assets SET status = 'DISPOSED' WHERE id = ?").run(asset.id);
      writeAudit(this.db, ctx, 'UPDATE', 'ASSET', asset.id, { status: asset.status }, { status: 'DISPOSED', proceeds: i.proceeds });
      return { journalId: j.id, gainOrLoss: i.proceeds - book };
    })();
  }
}
