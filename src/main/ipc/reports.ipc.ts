import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { BusinessHeader } from '@shared/types';
import { requireCtx } from '../context';
import type { Services } from '../services/container';
import { agingToTable, balanceSheetToTable, budgetToTable, cashFlowToTable, ledgerToTable, profitLossToTable, trialBalanceToTable } from '../services/export/report-tables';
import { toPdf } from '../services/export/pdf.exporter';
import type { ExportTable } from '../services/export/table';
import { toXlsx } from '../services/export/xlsx.exporter';
import { todayLocal } from '../utils/clock';
import type { Register } from './router';

export interface ReportDeps {
  showSaveDialog(defaultName: string, ext: 'xlsx' | 'pdf'): Promise<string | undefined>;
  writeFile(path: string, data: Buffer): Promise<void>;
}

const NAMES: Record<string, string> = {
  profitLoss: 'Laporan-Untung-Rugi', balanceSheet: 'Posisi-Keuangan', cashFlow: 'Arus-Uang', aging: 'Tagihan-Belum-Lunas',
  budget: 'Anggaran', trialBalance: 'Neraca-Saldo', ledger: 'Buku-Besar'
};

export function registerReports(register: Register, s: Services, db: Database.Database, deps: ReportDeps): void {
  const ctx = () => requireCtx(db);
  const need = <T>(v: T | undefined, what: string): T => { if (v === undefined) throw new AppError('VALIDATION_ERROR', `Parameter laporan kurang: ${what}`); return v; };

  register('report:profitLoss', (i) => s.profitLoss.getProfitAndLoss(ctx(), i.from, i.to));
  register('report:balanceSheet', (i) => s.balanceSheet.getBalanceSheet(ctx(), i.asOf));
  register('report:cashFlow', (i) => s.cashFlow.getCashFlow(ctx(), i.from, i.to));
  register('report:trialBalance', (i) => s.ledger.getTrialBalance(ctx(), i.asOf));
  register('ledger:get', (i) => s.ledger.getLedger(ctx(), i.accountId, i.from, i.to));
  register('coa:createAccount', (i) => s.accounts.create(ctx(), i));
  register('coa:rename', (i) => s.accounts.rename(ctx(), i.id, i.name));
  register('coa:setActive', (i) => s.accounts.setActive(ctx(), i.id, i.active));
  register('journal:list', (i) => s.journalQuery.list(ctx(), i ?? {}));
  register('journal:getLines', (i) => s.journalQuery.getLines(ctx(), i.journalId));
  register('journal:postManual', (i) => { const c = ctx(); return s.engine.post({ businessId: c.businessId, date: i.date, description: i.description, sourceModule: 'MANUAL', createdBy: c.userId }, i.lines); });
  register('journal:reverse', (i) => s.reversal.reverseJournalEntry(ctx(), i.journalId, i.reason, todayLocal()));
  register('period:list', (i) => s.periods.list(ctx(), i.year));
  register('period:lock', (i) => s.periods.lock(ctx(), i.periodKey));
  register('period:unlock', (i) => s.periods.unlock(ctx(), i.periodKey));
  register('fiscal:close', (i) => s.fiscal.closeFiscalYear(ctx(), i.year));
  register('fiscal:list', () => s.fiscal.list(ctx()));

  register('export:report', async (i) => {
    const c = ctx();
    const name: BusinessHeader = s.business.getHeader() ?? { name: 'Usaha', address: null, phone: null, email: null, logoDataUrl: null };
    let table: ExportTable; let slug: string;
    switch (i.report) {
      case 'profitLoss': { const from = need(i.from, 'from'); const to = need(i.to, 'to'); table = profitLossToTable(s.profitLoss.getProfitAndLoss(c, from, to), name); slug = `${from}_${to}`; break; }
      case 'cashFlow': { const from = need(i.from, 'from'); const to = need(i.to, 'to'); table = cashFlowToTable(s.cashFlow.getCashFlow(c, from, to), name); slug = `${from}_${to}`; break; }
      case 'balanceSheet': { const a = need(i.asOf, 'asOf'); table = balanceSheetToTable(s.balanceSheet.getBalanceSheet(c, a), name); slug = a; break; }
      case 'trialBalance': { const a = need(i.asOf, 'asOf'); table = trialBalanceToTable(s.ledger.getTrialBalance(c, a), name); slug = a; break; }
      case 'aging': { const type = need(i.type, 'type'); const a = i.asOf ?? todayLocal(); s.aging.refreshOverdue(c, a);
        table = agingToTable(s.aging.getAging(c, type, a), type === 'INVOICE' ? 'Tagihan ke Pelanggan' : 'Tagihan dari Pemasok', name); slug = a; break; }
      case 'budget': { const p = need(i.periodKey, 'periodKey'); table = budgetToTable(s.budget.getBudgetVsActual(c, p), p, name); slug = p; break; }
      case 'ledger': { const from = need(i.from, 'from'); const to = need(i.to, 'to'); const acc = need(i.accountId, 'accountId');
        table = ledgerToTable(s.ledger.getLedger(c, acc, from, to), from, to, name); slug = `${from}_${to}`; break; }
    }
    const path = await deps.showSaveDialog(`${NAMES[i.report]}-${slug}.${i.format}`, i.format);
    if (!path) return { canceled: true };
    await deps.writeFile(path, i.format === 'xlsx' ? await toXlsx(table) : await toPdf(table));
    return { filePath: path };
  });
}
