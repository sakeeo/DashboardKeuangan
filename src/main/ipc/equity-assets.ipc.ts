import type Database from 'better-sqlite3';
import { requireCtx } from '../context';
import type { Services } from '../services/container';
import { todayLocal } from '../utils/clock';
import type { Register } from './router';

export function registerEquityAssets(register: Register, s: Services, db: Database.Database): void {
  const ctx = () => requireCtx(db);

  register('equity:injectCapital', (i) => s.equity.injectCapital(ctx(), i));
  register('equity:withdrawDrawings', (i) => s.equity.withdrawDrawings(ctx(), i));
  register('asset:list', () => s.assets.list(ctx()));
  register('asset:suggestAccounts', (i) => s.assets.suggestAccounts(ctx(), i.assetAccountId));
  register('asset:register', (i) => s.assets.register(ctx(), i));
  register('asset:runDepreciation', (i) => s.assets.runDepreciationUpTo(ctx(), i?.periodKey ?? todayLocal().slice(0, 7)));
  register('asset:dispose', (i) => s.assets.dispose(ctx(), i));
  register('budget:set', (i) => { s.budget.set(ctx(), i); return null; });
  register('budget:remove', (i) => { s.budget.remove(ctx(), i.accountId, i.periodKey); return null; });
  register('budget:vsActual', (i) => s.budget.getBudgetVsActual(ctx(), i.periodKey));
}
