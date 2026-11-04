import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate, JournalLineInput } from '@shared/types';
import { CreateTransactionSchema, type CreateTransactionInput } from '@shared/schemas/transaction';
import { newId } from '@main/utils/id';
import { nextNumber } from '@main/utils/numbering';
import { writeAudit } from '@main/utils/audit';
import { AccountingEngine } from './accounting/engine.service';
import { ReversalService } from './accounting/reversal.service';
import { FinancialAccountService } from './financial-account.service';

export interface CategoryRow { id: string; name: string; type: 'INCOME' | 'EXPENSE'; accountId: string }

export interface TransactionFilter {
  from?: IsoDate; to?: IsoDate;
  type?: 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'CAPITAL' | 'DRAWING' | 'OPENING_BALANCE';
  financialAccountId?: string; status?: 'POSTED' | 'REVERSED'; q?: string; limit?: number; offset?: number;
  sort?: { key: 'date' | 'amount' | 'description' | 'number'; dir: 'asc' | 'desc' };
}

const SORT_COLUMNS = { date: 't.transaction_date', amount: 't.total_amount', description: 't.description', number: 't.transaction_number' } as const;
export interface TransactionListRow {
  id: string; number: string; type: string; date: IsoDate; description: string | null;
  amount: number; status: string; accountLabel: string; categoryName: string | null;
}

export function buildJournalLines(
  kind: 'INCOME' | 'EXPENSE' | 'TRANSFER', amount: number, a: { cashAccountId: string; counterAccountId: string }
): JournalLineInput[] {
  return kind === 'INCOME'
    ? [{ accountId: a.cashAccountId, debit: amount, credit: 0 }, { accountId: a.counterAccountId, debit: 0, credit: amount }]
    : [{ accountId: a.counterAccountId, debit: amount, credit: 0 }, { accountId: a.cashAccountId, debit: 0, credit: amount }];
}

export interface SourceTransactionParams {
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'CAPITAL' | 'DRAWING';
  date: IsoDate; amount: number; description: string; referenceNumber?: string; idempotencyKey: string;
  lines: JournalLineInput[]; counterAccountId: string;
}
export interface SourceTransactionResult { transactionId: string; journalId: string; transactionNumber: string; deduplicated: boolean }

/** Menyimpan dokumen sumber + jurnalnya secara atomik; idempoten berdasarkan idempotencyKey. */
export function recordSourceTransaction(db: Database.Database, engine: AccountingEngine, ctx: Ctx, p: SourceTransactionParams): SourceTransactionResult {
  return db.transaction((): SourceTransactionResult => {
    const dup = db.prepare('SELECT id, journal_entry_id, transaction_number FROM transactions WHERE business_id = ? AND idempotency_key = ?')
      .get(ctx.businessId, p.idempotencyKey) as any;
    if (dup) return { transactionId: dup.id, journalId: dup.journal_entry_id, transactionNumber: dup.transaction_number, deduplicated: true };
    const txId = newId();
    const number = nextNumber(db, 'transactions', 'transaction_number', ctx.businessId, 'TRX', p.date);
    db.prepare(`INSERT INTO transactions (id, business_id, transaction_number, transaction_type, transaction_date, description, total_amount, status, reference_number, idempotency_key, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'POSTED', ?, ?, ?)`).run(txId, ctx.businessId, number, p.type, p.date, p.description, p.amount, p.referenceNumber ?? null, p.idempotencyKey, ctx.userId);
    const journal = engine.post(
      { businessId: ctx.businessId, date: p.date, description: p.description, sourceModule: 'TRANSACTION', transactionId: txId, createdBy: ctx.userId }, p.lines);
    db.prepare('UPDATE transactions SET journal_entry_id = ? WHERE id = ?').run(journal.id, txId);
    db.prepare('INSERT INTO transaction_lines (id, transaction_id, account_id, amount, description) VALUES (?, ?, ?, ?, ?)')
      .run(newId(), txId, p.counterAccountId, p.amount, p.description);
    writeAudit(db, ctx, 'CREATE', 'TRANSACTION', txId, undefined, { type: p.type, amount: p.amount, number });
    return { transactionId: txId, journalId: journal.id, transactionNumber: number, deduplicated: false };
  })();
}

export class TransactionService {
  private readonly financial: FinancialAccountService;

  constructor(
    private readonly db: Database.Database,
    private readonly engine: AccountingEngine = new AccountingEngine(db),
    private readonly reversal: ReversalService = new ReversalService(db, engine)
  ) {
    this.financial = new FinancialAccountService(db);
  }

  listCategories(ctx: Ctx, type?: 'INCOME' | 'EXPENSE'): CategoryRow[] {
    const rows = this.db.prepare(`SELECT id, name, type, account_id FROM categories WHERE business_id = ? AND is_active = 1 AND (? IS NULL OR type = ?) ORDER BY rowid`)
      .all(ctx.businessId, type ?? null, type ?? null) as any[];
    return rows.map((r) => ({ id: r.id, name: r.name, type: r.type, accountId: r.account_id }));
  }

  create(ctx: Ctx, raw: CreateTransactionInput) {
    const input = CreateTransactionSchema.parse(raw);
    return this.db.transaction(() => {
      const dup = this.db.prepare('SELECT id, journal_entry_id, transaction_number FROM transactions WHERE business_id = ? AND idempotency_key = ?')
        .get(ctx.businessId, input.idempotencyKey) as any;
      if (dup) return { transactionId: dup.id as string, journalId: dup.journal_entry_id as string, transactionNumber: dup.transaction_number as string, deduplicated: true };

      let cashAccountId: string; let counterAccountId: string; let description: string;
      if (input.type === 'TRANSFER') {
        if (input.fromFinancialAccountId === input.toFinancialAccountId) throw new AppError('SAME_ACCOUNT_TRANSFER', 'Rekening asal dan tujuan tidak boleh sama');
        const from = this.financial.getById(ctx, input.fromFinancialAccountId);
        const to = this.financial.getById(ctx, input.toFinancialAccountId);
        if (!from.isActive || !to.isActive) throw new AppError('VALIDATION_ERROR', 'Rekening nonaktif tidak bisa dipakai');
        cashAccountId = from.accountId; counterAccountId = to.accountId; description = input.description ?? 'Pindah uang';
      } else {
        const fa = this.financial.getById(ctx, input.financialAccountId);
        if (!fa.isActive) throw new AppError('VALIDATION_ERROR', 'Rekening nonaktif tidak bisa dipakai');
        const cat = this.db.prepare('SELECT * FROM categories WHERE business_id = ? AND id = ? AND is_active = 1').get(ctx.businessId, input.categoryId) as any;
        if (!cat) throw new AppError('NOT_FOUND', 'Kategori tidak ditemukan', { id: input.categoryId });
        if (cat.type !== input.type) throw new AppError('CATEGORY_TYPE_MISMATCH', 'Jenis kategori tidak sesuai dengan jenis catatan');
        cashAccountId = fa.accountId; counterAccountId = cat.account_id; description = input.description ?? cat.name;
      }

      return recordSourceTransaction(this.db, this.engine, ctx, {
        type: input.type, date: input.date, amount: input.amount, description, referenceNumber: input.referenceNumber,
        idempotencyKey: input.idempotencyKey, counterAccountId,
        lines: buildJournalLines(input.type, input.amount, { cashAccountId, counterAccountId })
      });
    })();
  }

  reverse(ctx: Ctx, transactionId: string, reason: string, today: IsoDate): { reversalJournalId: string } {
    return this.db.transaction(() => {
      const t = this.db.prepare('SELECT * FROM transactions WHERE id = ? AND business_id = ?').get(transactionId, ctx.businessId) as any;
      if (!t) throw new AppError('NOT_FOUND', 'Catatan tidak ditemukan');
      if (t.transaction_type === 'OPENING_BALANCE') throw new AppError('NOT_REVERSIBLE', 'Saldo awal tidak dapat dibatalkan');
      if (t.status !== 'POSTED') throw new AppError('INVALID_DOCUMENT_STATE', 'Catatan sudah dibatalkan');
      const res = this.reversal.reverseJournalEntry(ctx, t.journal_entry_id, reason, today);
      this.db.prepare("UPDATE transactions SET status = 'REVERSED', updated_at = datetime('now') WHERE id = ?").run(transactionId);
      writeAudit(this.db, ctx, 'REVERSE', 'TRANSACTION', transactionId, { status: 'POSTED' }, { status: 'REVERSED', reason });
      return { reversalJournalId: res.reversalId };
    })();
  }

  list(ctx: Ctx, f: TransactionFilter = {}): { rows: TransactionListRow[]; total: number } {
    const where: string[] = ['t.business_id = ?']; const params: unknown[] = [ctx.businessId];
    if (f.from) { where.push('t.transaction_date >= ?'); params.push(f.from); }
    if (f.to) { where.push('t.transaction_date <= ?'); params.push(f.to); }
    if (f.type) { where.push('t.transaction_type = ?'); params.push(f.type); }
    if (f.status) { where.push('t.status = ?'); params.push(f.status); }
    if (f.q) {
      const like = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      where.push("(t.description LIKE ? ESCAPE '\\' OR t.transaction_number LIKE ? ESCAPE '\\')"); params.push(like, like);
    }
    if (f.financialAccountId) {
      where.push(`EXISTS (SELECT 1 FROM journal_lines jl JOIN financial_accounts fa ON fa.account_id = jl.account_id
        WHERE jl.journal_entry_id = t.journal_entry_id AND fa.id = ?)`);
      params.push(f.financialAccountId);
    }
    const w = where.join(' AND ');
    const order = f.sort && f.sort.key in SORT_COLUMNS
      ? `${SORT_COLUMNS[f.sort.key]} ${f.sort.dir === 'asc' ? 'ASC' : 'DESC'}, t.transaction_number DESC`
      : 't.transaction_date DESC, t.transaction_number DESC';
    const total = this.db.prepare(`SELECT COUNT(*) FROM transactions t WHERE ${w}`).pluck().get(...params) as number;
    const rows = this.db.prepare(`SELECT t.* FROM transactions t WHERE ${w} ORDER BY ${order} LIMIT ? OFFSET ?`)
      .all(...params, f.limit ?? 50, f.offset ?? 0) as any[];
    const catStmt = this.db.prepare(`SELECT a.name FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id
      WHERE jl.journal_entry_id = ? AND jl.account_id NOT IN (SELECT account_id FROM financial_accounts) ORDER BY jl.rowid LIMIT 1`);
    const labelStmt = this.db.prepare(`SELECT fa.name, jl.debit, jl.credit FROM journal_lines jl
      JOIN financial_accounts fa ON fa.account_id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid`);
    return {
      total,
      rows: rows.map((r) => {
        const names = labelStmt.all(r.journal_entry_id) as { name: string; debit: number; credit: number }[];
        const accountLabel = r.transaction_type === 'TRANSFER'
          ? `${names.find((n) => n.credit > 0)?.name ?? ''} → ${names.find((n) => n.debit > 0)?.name ?? ''}`
          : names[0]?.name ?? '';
        return { id: r.id, number: r.transaction_number, type: r.transaction_type, date: r.transaction_date,
          description: r.description, amount: r.total_amount, status: r.status, accountLabel,
          categoryName: r.transaction_type === 'TRANSFER' ? null : (catStmt.pluck().get(r.journal_entry_id) as string | undefined) ?? null };
      })
    };
  }
}
