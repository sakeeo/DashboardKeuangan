import type Database from 'better-sqlite3';
import { requireCtx } from '../context';
import type { Services } from '../services/container';
import { SampleDataService } from '../services/sample-data.service';
import { todayLocal } from '../utils/clock';
import type { Register } from './router';

export function registerCash(register: Register, s: Services, db: Database.Database): void {
  const ctx = () => requireCtx(db);

  register('business:getProfile', () => s.business.getProfile());
  register('business:setup', (input) => ({ businessId: s.business.setup(input).businessId }));
  register('business:updateProfile', (input) => s.business.updateProfile(ctx(), input));
  register('business:setLogo', (input) => s.business.setLogo(ctx(), input.dataUrl));
  register('business:loadSampleData', () => new SampleDataService(db, s).load(todayLocal()));
  register('business:completeSetup', () => { s.business.completeSetup(ctx()); return null; });
  register('coa:getAccounts', () => s.accounts.list(ctx()));
  register('category:list', (input) => s.transactions.listCategories(ctx(), input?.type));
  register('financialAccount:list', (input) => s.financial.list(ctx(), { includeInactive: input?.includeInactive }));
  register('financialAccount:create', (input) => s.financial.create(ctx(), input));
  register('financialAccount:deactivate', (input) => { s.financial.deactivate(ctx(), input.id); return null; });
  register('openingBalance:post', (input) => s.opening.post(ctx(), input));
  register('transaction:create', (input) => s.transactions.create(ctx(), input));
  register('transaction:reverse', (input) => s.transactions.reverse(ctx(), input.id, input.reason, todayLocal()));
  register('transaction:list', (input) => s.transactions.list(ctx(), input ?? {}));
  register('reconciliation:statement', (i) => s.reconciliation.getStatement(ctx(), i.financialAccountId, i.from, i.to));
  register('reconciliation:mark', (i) => { s.reconciliation.mark(ctx(), i.financialAccountId, i.lineIds); return null; });
  register('reconciliation:unmark', (i) => { s.reconciliation.unmark(ctx(), i.financialAccountId, i.lineIds); return null; });
  register('reconciliation:summary', (i) => s.reconciliation.summary(ctx(), i.financialAccountId, i.statementBalance, i.asOf));
}
