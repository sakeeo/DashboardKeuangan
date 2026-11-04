import type Database from 'better-sqlite3';
import { requireCtx } from '../context';
import type { Services } from '../services/container';
import { todayLocal } from '../utils/clock';
import type { Register } from './router';

export function registerDashboard(register: Register, s: Services, db: Database.Database): void {
  register('dashboard:getSummary', (i) => {
    const ctx = requireCtx(db); const today = todayLocal();
    s.aging.refreshOverdue(ctx, today);
    return s.dashboard.getSummary(ctx, i.preset, today);
  });
}
