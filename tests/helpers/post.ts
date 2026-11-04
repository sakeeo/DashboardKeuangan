import type Database from 'better-sqlite3';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import type { Ctx, IsoDate, PostedJournal, SourceModule } from '@shared/types';

export function makePoster(db: Database.Database, ctx: Ctx, acc: Record<string, string>) {
  const engine = new AccountingEngine(db);
  return (date: IsoDate, lines: [code: string, debit: number, credit: number][], source: SourceModule = 'MANUAL'): PostedJournal =>
    engine.post({ businessId: ctx.businessId, date, description: 'uji', sourceModule: source, createdBy: ctx.userId },
      lines.map(([c, d, k]) => ({ accountId: acc[c], debit: d, credit: k })));
}
