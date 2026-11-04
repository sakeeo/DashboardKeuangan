# T2 — Mesin Akuntansi

Konteks wajib: INDEX bagian 1–5. Semua file service di `src/main/services/accounting/` (INDEX D-10). Tes di `tests/accounting/`.

Helper tes bersama yang dibuat di fase ini (`tests/helpers/expect-code.ts`, dipakai fase berikutnya):

```ts
import { expect } from 'vitest';
import type { AppError } from '@shared/errors';

export function expectCode(fn: () => unknown, code: string): void {
  try { fn(); } catch (e) { expect((e as AppError).code).toBe(code); return; }
  throw new Error(`Diharapkan melempar AppError ${code}, tetapi tidak melempar`);
}
```

---

## T2.1 `AccountService` (COA) 🟡

**Butuh:** T1.4

**Files:**
- Create: `src/main/services/accounting/account.service.ts`, `tests/helpers/expect-code.ts`
- Test: `tests/accounting/account.service.test.ts`

**Interfaces — Produces:**

```ts
export interface AccountRow { id: string; code: string; name: string; type: AccountType; normal: 'DEBIT'|'CREDIT';
  cashFlowActivity: CashFlowActivity; isSystem: boolean; isActive: boolean }
export class AccountService {
  constructor(db: Database.Database)
  list(ctx: Ctx): AccountRow[]                       // urut kode
  getByCode(ctx: Ctx, code: string): AccountRow      // ACCOUNT_NOT_FOUND
  create(ctx: Ctx, input: { code: string; name: string; type: AccountType; normal?: 'DEBIT'|'CREDIT'; cashFlowActivity?: CashFlowActivity }): AccountRow
  rename(ctx: Ctx, id: string, name: string): AccountRow
  setActive(ctx: Ctx, id: string, active: boolean): AccountRow
  hasHistory(ctx: Ctx, id: string): boolean
  remove(ctx: Ctx, id: string): void
}
```

Aturan:
- Kode `/^[1-8]\d{3}$/`; digit pertama menentukan tipe: `1` ASSET, `2` LIABILITY, `3` EQUITY, `4` dan `7` REVENUE, `5` `6` `8` EXPENSE. Kode/tipe tidak cocok → `INVALID_ACCOUNT_CODE`.
- Kode ganda per bisnis → `DUPLICATE_ACCOUNT_CODE`.
- `normal` bawaan: ASSET/EXPENSE → DEBIT, lainnya CREDIT; boleh ditimpa (akun kontra).
- Akun sistem (`is_system = 1`) tidak boleh dinonaktifkan atau dihapus → `SYSTEM_ACCOUNT_PROTECTED`.
- Akun non-sistem punya riwayat (ada baris jurnal) → tidak boleh dinonaktifkan/dihapus → `HAS_OUTSTANDING_BALANCE`.

- [ ] **Step 1: Tulis tes** — `tests/accounting/account.service.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { AccountService } from '@main/services/accounting/account.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  return { db, ctx, acc, svc: new AccountService(db) };
}
function addHistory(db: ReturnType<typeof createTestDb>, ctx: { businessId: string }, a: string, b: string) {
  db.prepare("INSERT INTO journal_entries (id, business_id, journal_number, journal_date, description, source_module) VALUES ('jx', ?, 'JRN-202601-0001', '2026-01-01', 'x', 'MANUAL')").run(ctx.businessId);
  db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('lx1','jx',?,10,0)").run(a);
  db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('lx2','jx',?,0,10)").run(b);
}

describe('AccountService', () => {
  it('list mengembalikan 30 akun terurut kode', () => {
    const { svc, ctx } = setup(); const rows = svc.list(ctx);
    expect(rows).toHaveLength(30);
    expect(rows[0].code).toBe('1101');
    expect(rows.at(-1)!.code).toBe('8201');
  });
  it('create menurunkan saldo normal dari tipe dan menolak kode ganda', () => {
    const { svc, ctx } = setup();
    const row = svc.create(ctx, { code: '1205', name: 'BRI', type: 'ASSET' });
    expect(row.normal).toBe('DEBIT');
    expectCode(() => svc.create(ctx, { code: '1205', name: 'Dobel', type: 'ASSET' }), 'DUPLICATE_ACCOUNT_CODE');
  });
  it('menolak kode yang tidak cocok dengan tipe', () => {
    const { svc, ctx } = setup();
    expectCode(() => svc.create(ctx, { code: '9999', name: 'X', type: 'ASSET' }), 'INVALID_ACCOUNT_CODE');
    expectCode(() => svc.create(ctx, { code: '4999', name: 'X', type: 'EXPENSE' }), 'INVALID_ACCOUNT_CODE');
  });
  it('akun sistem tidak bisa dinonaktifkan atau dihapus', () => {
    const { svc, ctx, acc } = setup();
    expectCode(() => svc.setActive(ctx, acc['1301'], false), 'SYSTEM_ACCOUNT_PROTECTED');
    expectCode(() => svc.remove(ctx, acc['1301']), 'SYSTEM_ACCOUNT_PROTECTED');
  });
  it('akun non-sistem berriwayat tidak bisa dinonaktifkan; tanpa riwayat bisa dihapus', () => {
    const { db, svc, ctx, acc } = setup();
    addHistory(db, ctx, acc['1202'], acc['4101']);
    expect(svc.hasHistory(ctx, acc['1202'])).toBe(true);
    expectCode(() => svc.setActive(ctx, acc['1202'], false), 'HAS_OUTSTANDING_BALANCE');
    const baru = svc.create(ctx, { code: '6902', name: 'Lain', type: 'EXPENSE' });
    svc.remove(ctx, baru.id);
    expect(svc.list(ctx).some((r) => r.code === '6902')).toBe(false);
  });
  it('rename mengubah nama saja', () => {
    const { svc, ctx, acc } = setup();
    expect(svc.rename(ctx, acc['1202'], 'BCA Cadangan').name).toBe('BCA Cadangan');
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal** — `npx vitest run tests/accounting/account.service.test.ts` → FAIL.
- [ ] **Step 3: Implementasi** `account.service.ts`:

```ts
import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { AccountType, CashFlowActivity, Ctx } from '@shared/types';
import { newId } from '@main/utils/id';

export interface AccountRow { id: string; code: string; name: string; type: AccountType; normal: 'DEBIT' | 'CREDIT';
  cashFlowActivity: CashFlowActivity; isSystem: boolean; isActive: boolean }

const TYPE_BY_DIGIT: Record<string, AccountType> = { '1': 'ASSET', '2': 'LIABILITY', '3': 'EQUITY', '4': 'REVENUE', '5': 'EXPENSE', '6': 'EXPENSE', '7': 'REVENUE', '8': 'EXPENSE' };

const map = (r: any): AccountRow => ({ id: r.id, code: r.code, name: r.name, type: r.account_type, normal: r.normal_balance,
  cashFlowActivity: r.cash_flow_activity, isSystem: r.is_system === 1, isActive: r.is_active === 1 });

export class AccountService {
  constructor(private readonly db: Database.Database) {}

  list(ctx: Ctx): AccountRow[] {
    return this.db.prepare('SELECT * FROM accounts WHERE business_id = ? ORDER BY code').all(ctx.businessId).map(map);
  }
  private get(ctx: Ctx, id: string): AccountRow {
    const r = this.db.prepare('SELECT * FROM accounts WHERE business_id = ? AND id = ?').get(ctx.businessId, id);
    if (!r) throw new AppError('ACCOUNT_NOT_FOUND', 'Akun tidak ditemukan', { id });
    return map(r);
  }
  getByCode(ctx: Ctx, code: string): AccountRow {
    const r = this.db.prepare('SELECT * FROM accounts WHERE business_id = ? AND code = ?').get(ctx.businessId, code);
    if (!r) throw new AppError('ACCOUNT_NOT_FOUND', `Akun ${code} tidak ditemukan`, { code });
    return map(r);
  }
  hasHistory(ctx: Ctx, id: string): boolean {
    return !!this.db.prepare(`SELECT 1 FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
      WHERE je.business_id = ? AND jl.account_id = ? LIMIT 1`).get(ctx.businessId, id);
  }
  create(ctx: Ctx, input: { code: string; name: string; type: AccountType; normal?: 'DEBIT' | 'CREDIT'; cashFlowActivity?: CashFlowActivity }): AccountRow {
    if (!/^[1-8]\d{3}$/.test(input.code) || TYPE_BY_DIGIT[input.code[0]] !== input.type) {
      throw new AppError('INVALID_ACCOUNT_CODE', `Kode ${input.code} tidak cocok untuk tipe ${input.type}`);
    }
    return this.db.transaction(() => {
      if (this.db.prepare('SELECT 1 FROM accounts WHERE business_id = ? AND code = ?').get(ctx.businessId, input.code)) {
        throw new AppError('DUPLICATE_ACCOUNT_CODE', `Kode akun ${input.code} sudah dipakai`);
      }
      const id = newId();
      const normal = input.normal ?? (input.type === 'ASSET' || input.type === 'EXPENSE' ? 'DEBIT' : 'CREDIT');
      this.db.prepare(`INSERT INTO accounts (id, business_id, code, name, account_type, normal_balance, cash_flow_activity, is_system)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0)`).run(id, ctx.businessId, input.code, input.name.trim(), input.type, normal, input.cashFlowActivity ?? 'NONE');
      return this.get(ctx, id);
    })();
  }
  rename(ctx: Ctx, id: string, name: string): AccountRow {
    this.get(ctx, id);
    this.db.prepare('UPDATE accounts SET name = ? WHERE business_id = ? AND id = ?').run(name.trim(), ctx.businessId, id);
    return this.get(ctx, id);
  }
  private assertRemovable(ctx: Ctx, a: AccountRow): void {
    if (a.isSystem) throw new AppError('SYSTEM_ACCOUNT_PROTECTED', 'Akun sistem tidak boleh dinonaktifkan atau dihapus');
    if (this.hasHistory(ctx, a.id)) throw new AppError('HAS_OUTSTANDING_BALANCE', 'Akun sudah punya riwayat transaksi');
  }
  setActive(ctx: Ctx, id: string, active: boolean): AccountRow {
    const a = this.get(ctx, id);
    if (!active) this.assertRemovable(ctx, a);
    this.db.prepare('UPDATE accounts SET is_active = ? WHERE business_id = ? AND id = ?').run(active ? 1 : 0, ctx.businessId, id);
    return this.get(ctx, id);
  }
  remove(ctx: Ctx, id: string): void {
    this.assertRemovable(ctx, this.get(ctx, id));
    this.db.prepare('DELETE FROM accounts WHERE business_id = ? AND id = ?').run(ctx.businessId, id);
  }
}
```

- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(accounting): AccountService (COA)"`

**Verify:** `npx vitest run tests/accounting/account.service.test.ts`. **Impacts:** —

---

## T2.2 `PeriodService` (buka/kunci periode) 🟡

**Butuh:** T1.4 (paralel dengan T2.1)

**Files:**
- Create: `src/main/services/accounting/period.service.ts`, `src/main/utils/audit.ts`
- Modify: `src/main/utils/date.ts` (tambah `assertIsoDate`)
- Test: `tests/accounting/period.service.test.ts`

**Interfaces — Produces:**

```ts
// date.ts
export function assertIsoDate(date: string): void;   // /^\d{4}-\d{2}-\d{2}$/ dan tanggal nyata, else AppError VALIDATION_ERROR
// audit.ts
export function writeAudit(db: Database.Database, ctx: Ctx, action: string, entityType: string, entityId: string, oldValue?: unknown, newValue?: unknown): void;
// period.service.ts
export interface PeriodRow { id: string; periodKey: string; startDate: IsoDate; endDate: IsoDate; status: 'OPEN' | 'LOCKED' }
export class PeriodService {
  constructor(db: Database.Database)
  ensurePeriod(ctx: Ctx, date: IsoDate): PeriodRow    // membuat periode OPEN bila belum ada
  isLocked(ctx: Ctx, date: IsoDate): boolean
  lock(ctx: Ctx, periodKey: string): PeriodRow        // idempoten; audit LOCK_PERIOD
  unlock(ctx: Ctx, periodKey: string): PeriodRow      // audit UNLOCK_PERIOD (T6.4 menambah penolakan bila tahun sudah ditutup)
  list(ctx: Ctx, year: number): PeriodRow[]
}
```

- [ ] **Step 1: Tulis tes** — `tests/accounting/period.service.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { PeriodService } from '@main/services/accounting/period.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

describe('PeriodService', () => {
  it('ensurePeriod membuat periode OPEN dengan rentang bulan benar dan idempoten', () => {
    const db = createTestDb(); const { ctx } = makeBusiness(db); const svc = new PeriodService(db);
    const p = svc.ensurePeriod(ctx, '2026-02-15');
    expect(p).toMatchObject({ periodKey: '2026-02', startDate: '2026-02-01', endDate: '2026-02-28', status: 'OPEN' });
    expect(svc.ensurePeriod(ctx, '2026-02-01').id).toBe(p.id);
  });
  it('lock dan unlock mengubah isLocked dan mencatat audit', () => {
    const db = createTestDb(); const { ctx } = makeBusiness(db); const svc = new PeriodService(db);
    svc.lock(ctx, '2026-03');
    expect(svc.isLocked(ctx, '2026-03-20')).toBe(true);
    expect(svc.isLocked(ctx, '2026-04-01')).toBe(false);
    svc.lock(ctx, '2026-03'); // idempoten
    svc.unlock(ctx, '2026-03');
    expect(svc.isLocked(ctx, '2026-03-20')).toBe(false);
    const actions = db.prepare("SELECT action FROM audit_logs WHERE entity_type='PERIOD' ORDER BY rowid").pluck().all();
    expect(actions).toEqual(['LOCK_PERIOD', 'UNLOCK_PERIOD']);
  });
  it('menolak format tanggal tidak valid', () => {
    const db = createTestDb(); const { ctx } = makeBusiness(db);
    expectCode(() => new PeriodService(db).ensurePeriod(ctx, '2026-13-40'), 'VALIDATION_ERROR');
  });
});
```

- [ ] **Step 2: Jalankan, gagal.**
- [ ] **Step 3: Implementasi.**
  - `assertIsoDate`: cek regex lalu `new Date(date + 'T00:00:00Z').toISOString().slice(0,10) === date`; gagal → `AppError('VALIDATION_ERROR', 'Tanggal tidak valid: ' + date)`.
  - `writeAudit`: `INSERT INTO audit_logs (id, business_id, user_id, action, entity_type, entity_id, old_value, new_value)`, nilai di-`JSON.stringify` atau `null` bila `undefined`.
  - `PeriodService.ensurePeriod`: `assertIsoDate`; `key = periodKeyOf(date)`; SELECT dari `accounting_periods WHERE business_id=? AND period_key=?`; bila tidak ada INSERT (`id=newId()`, rentang dari `monthRange(key)`, status `OPEN`). `lock`: ensure → bila sudah LOCKED kembalikan; UPDATE `status='LOCKED', locked_at=datetime('now'), locked_by=ctx.userId` lalu `writeAudit(db, ctx, 'LOCK_PERIOD', 'PERIOD', id, {status:'OPEN'}, {status:'LOCKED'})`. `unlock` kebalikannya (`locked_at/locked_by = NULL`, action `UNLOCK_PERIOD`). `ensurePeriod` untuk `lock/unlock` memakai `${periodKey}-01`.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(accounting): PeriodService dan audit log"`

**Verify:** `npx vitest run tests/accounting/period.service.test.ts`. **Impacts:** —

---

## T2.3 `AccountingEngine` (validasi + posting atomik) 🔴

**Butuh:** T2.1, T2.2

**Files:**
- Create: `src/main/services/accounting/engine.service.ts`
- Test: `tests/accounting/engine.test.ts`

**Interfaces — Consumes:** `PeriodService.ensurePeriod`, `nextNumber`, `writeAudit`, `newId`, tipe `JournalLineInput/JournalEntryInput/PostedJournal`.
**Produces:**

```ts
export class AccountingEngine {
  constructor(db: Database.Database, periods?: PeriodService)
  validateLines(lines: JournalLineInput[]): void        // melempar AppError; tidak menyentuh DB
  post(entry: JournalEntryInput, lines: JournalLineInput[]): PostedJournal   // atomik
}
```

Aturan `post` (urutan pemeriksaan penting untuk tes):
1. `validateLines`: < 2 baris → `MIN_LINES`; nilai bukan integer aman → `INVALID_AMOUNT`; nilai < 0 → `NEGATIVE_AMOUNT`; baris yang kedua sisinya > 0 atau kedua-duanya 0 → `INVALID_AMOUNT`; total debit ≠ total kredit (selisih 1 Rupiah pun) → `UNBALANCED_JOURNAL_ERROR` dengan `details {debit, credit, diff}`.
2. Dalam `db.transaction`: akun harus ada dan aktif (`ACCOUNT_NOT_FOUND`, `ACCOUNT_INACTIVE`); `ensurePeriod`, bila `LOCKED` → `PERIOD_LOCKED`; nomor `JRN-YYYYMM-NNNN`; INSERT header `status='POSTED'`, INSERT baris; `writeAudit('CREATE','JOURNAL')`.

- [ ] **Step 1: Tulis tes** — `tests/accounting/engine.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { PeriodService } from '@main/services/accounting/period.service';
import type { JournalEntryInput, JournalLineInput } from '@shared/types';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const engine = new AccountingEngine(db);
  const entry = (date = '2026-01-10'): JournalEntryInput => ({ businessId: ctx.businessId, date, description: 'uji', sourceModule: 'MANUAL', createdBy: ctx.userId });
  const jual = (amount = 1_000_000): JournalLineInput[] => [
    { accountId: acc['1102'], debit: amount, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: amount }];
  const count = (t: string) => db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get() as number;
  return { db, ctx, acc, engine, entry, jual, count };
}

describe('AccountingEngine.post', () => {
  it('1.1 memposting pemasukan Rp1.000.000 sebagai jurnal POSTED seimbang', () => {
    const { engine, entry, jual, count, db } = setup();
    const r = engine.post(entry(), jual());
    expect(r.journalNumber).toBe('JRN-202601-0001');
    expect(count('journal_entries')).toBe(1);
    expect(count('journal_lines')).toBe(2);
    expect(db.prepare('SELECT status FROM journal_entries WHERE id=?').pluck().get(r.id)).toBe('POSTED');
    expect(engine.post(entry(), jual()).journalNumber).toBe('JRN-202601-0002');
  });
  it('1.2 menolak jurnal timpang 500.000 vs 400.000 tanpa menyimpan apa pun', () => {
    const { engine, entry, acc, count } = setup();
    expectCode(() => engine.post(entry(), [
      { accountId: acc['1102'], debit: 500_000, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 400_000 }]), 'UNBALANCED_JOURNAL_ERROR');
    expect(count('journal_entries')).toBe(0);
    expect(count('journal_lines')).toBe(0);
  });
  it('INV-1: selisih Rp1 pun ditolak', () => {
    const { engine, entry, acc } = setup();
    expectCode(() => engine.post(entry(), [
      { accountId: acc['1102'], debit: 1_000_001, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 1_000_000 }]), 'UNBALANCED_JOURNAL_ERROR');
  });
  it('INV-2: satu baris ditolak MIN_LINES', () => {
    const { engine, entry, acc } = setup();
    expectCode(() => engine.post(entry(), [{ accountId: acc['1102'], debit: 5, credit: 0 }]), 'MIN_LINES');
  });
  it('INV-3: baris negatif, pecahan, dua-sisi, dan nol ditolak', () => {
    const { engine, entry, acc } = setup();
    const a = acc['1102']; const b = acc['4101'];
    expectCode(() => engine.post(entry(), [{ accountId: a, debit: -5, credit: 0 }, { accountId: b, debit: 0, credit: -5 }]), 'NEGATIVE_AMOUNT');
    expectCode(() => engine.post(entry(), [{ accountId: a, debit: 10.5, credit: 0 }, { accountId: b, debit: 0, credit: 10.5 }]), 'INVALID_AMOUNT');
    expectCode(() => engine.post(entry(), [{ accountId: a, debit: 5, credit: 5 }, { accountId: b, debit: 0, credit: 0 }]), 'INVALID_AMOUNT');
    expectCode(() => engine.post(entry(), [{ accountId: a, debit: 0, credit: 0 }, { accountId: b, debit: 0, credit: 0 }]), 'INVALID_AMOUNT');
  });
  it('INV-7: menolak posting ke periode LOCKED, bulan lain tetap boleh', () => {
    const { db, ctx, engine, entry, jual, count } = setup();
    new PeriodService(db).lock(ctx, '2026-01');
    expectCode(() => engine.post(entry('2026-01-20'), jual()), 'PERIOD_LOCKED');
    expect(count('journal_entries')).toBe(0);
    expect(engine.post(entry('2026-02-02'), jual()).journalNumber).toBe('JRN-202602-0001');
  });
  it('menolak akun tak dikenal dan akun nonaktif', () => {
    const { db, engine, entry, acc } = setup();
    expectCode(() => engine.post(entry(), [{ accountId: 'x', debit: 5, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 5 }]), 'ACCOUNT_NOT_FOUND');
    db.prepare('UPDATE accounts SET is_active = 0 WHERE id = ?').run(acc['1202']);
    expectCode(() => engine.post(entry(), [{ accountId: acc['1202'], debit: 5, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 5 }]), 'ACCOUNT_INACTIVE');
  });
  it('atomik: rollback transaksi pemanggil membatalkan jurnal', () => {
    const { db, engine, entry, jual, count } = setup();
    expect(() => db.transaction(() => { engine.post(entry(), jual()); throw new Error('boom'); })()).toThrow('boom');
    expect(count('journal_entries')).toBe(0);
    expect(count('journal_lines')).toBe(0);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.**
- [ ] **Step 3: Implementasi** `engine.service.ts`:

```ts
import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, JournalEntryInput, JournalLineInput, PostedJournal } from '@shared/types';
import { newId } from '@main/utils/id';
import { nextNumber } from '@main/utils/numbering';
import { writeAudit } from '@main/utils/audit';
import { assertIsoDate } from '@main/utils/date';
import { PeriodService } from './period.service';

export class AccountingEngine {
  constructor(private readonly db: Database.Database, private readonly periods: PeriodService = new PeriodService(db)) {}

  validateLines(lines: JournalLineInput[]): void {
    if (lines.length < 2) throw new AppError('MIN_LINES', 'Jurnal minimal memiliki dua baris');
    let debit = 0; let credit = 0;
    lines.forEach((l, i) => {
      for (const v of [l.debit, l.credit]) {
        if (typeof v !== 'number' || !Number.isSafeInteger(v)) throw new AppError('INVALID_AMOUNT', 'Nominal harus bilangan bulat Rupiah', { line: i });
        if (v < 0) throw new AppError('NEGATIVE_AMOUNT', 'Nominal tidak boleh negatif', { line: i });
      }
      if ((l.debit > 0) === (l.credit > 0)) {
        throw new AppError('INVALID_AMOUNT', 'Setiap baris harus berisi tepat satu sisi (debit atau kredit) bernilai > 0', { line: i });
      }
      debit += l.debit; credit += l.credit;
    });
    if (debit !== credit) {
      throw new AppError('UNBALANCED_JOURNAL_ERROR', `Jurnal tidak seimbang: debit ${debit}, kredit ${credit}`, { debit, credit, diff: debit - credit });
    }
  }

  post(entry: JournalEntryInput, lines: JournalLineInput[]): PostedJournal {
    assertIsoDate(entry.date);
    this.validateLines(lines);
    return this.db.transaction((): PostedJournal => {
      this.assertAccounts(entry.businessId, lines);
      const ctx: Ctx = { businessId: entry.businessId, userId: entry.createdBy ?? null };
      if (this.periods.ensurePeriod(ctx, entry.date).status === 'LOCKED') {
        throw new AppError('PERIOD_LOCKED', `Periode ${entry.date.slice(0, 7)} sudah dikunci`, { date: entry.date });
      }
      const id = newId();
      const journalNumber = nextNumber(this.db, 'journal_entries', 'journal_number', entry.businessId, 'JRN', entry.date);
      this.db.prepare(`INSERT INTO journal_entries (id, business_id, transaction_id, journal_number, journal_date, description, source_module, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'POSTED')`).run(id, entry.businessId, entry.transactionId ?? null, journalNumber, entry.date, entry.description, entry.sourceModule);
      const ins = this.db.prepare('INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit, description) VALUES (?, ?, ?, ?, ?, ?)');
      for (const l of lines) ins.run(newId(), id, l.accountId, l.debit, l.credit, l.description ?? null);
      writeAudit(this.db, ctx, 'CREATE', 'JOURNAL', id, undefined, { journalNumber, date: entry.date, source: entry.sourceModule });
      return { id, journalNumber };
    })();
  }

  private assertAccounts(businessId: string, lines: JournalLineInput[]): void {
    const ids = [...new Set(lines.map((l) => l.accountId))];
    const rows = this.db.prepare(`SELECT id, is_active FROM accounts WHERE business_id = ? AND id IN (${ids.map(() => '?').join(',')})`)
      .all(businessId, ...ids) as { id: string; is_active: number }[];
    const found = new Map(rows.map((r) => [r.id, r.is_active]));
    for (const id of ids) {
      if (!found.has(id)) throw new AppError('ACCOUNT_NOT_FOUND', 'Akun jurnal tidak ditemukan', { id });
      if (found.get(id) !== 1) throw new AppError('ACCOUNT_INACTIVE', 'Akun jurnal nonaktif', { id });
    }
  }
}
```

- [ ] **Step 4: Jalankan** — PASS (8 tes). **Step 5: Commit** — `git add -A && git commit -m "feat(accounting): AccountingEngine posting atomik"`

**Verify:** `npx vitest run tests/accounting/engine.test.ts`. **Impacts:** —

---

## T2.4 `LedgerService` (buku besar, neraca saldo) 🔴

**Butuh:** T2.3

**Files:**
- Create: `src/main/services/accounting/balances.ts`, `src/main/services/accounting/ledger.service.ts`
- Test: `tests/accounting/ledger.service.test.ts`

**Interfaces — Produces:**

```ts
// balances.ts — dipakai ulang oleh laporan (T6) dan dashboard (T7)
export interface AccountMovement { accountId: string; code: string; name: string; type: AccountType;
  normal: 'DEBIT'|'CREDIT'; cashFlowActivity: CashFlowActivity; debit: number; credit: number }
export function getMovements(db: Database.Database, businessId: string, from: IsoDate | null, to: IsoDate,
  opts?: { excludeSources?: SourceModule[] }): AccountMovement[];  // semua akun, termasuk yang nol; jurnal COUNTED_JOURNAL; from=null = sejak awal
// ledger.service.ts
export interface LedgerRow { journalId: string; date: IsoDate; journalNumber: string; description: string; debit: number; credit: number; balance: number }
export interface LedgerResult { account: { id: string; code: string; name: string; normal: 'DEBIT'|'CREDIT' }; opening: number; rows: LedgerRow[]; closing: number }
export interface TrialBalanceRow { accountId: string; code: string; name: string; debitBalance: number; creditBalance: number }
export interface TrialBalance { asOf: IsoDate; rows: TrialBalanceRow[]; totalDebit: number; totalCredit: number; balanced: boolean }
export class LedgerService {
  constructor(db: Database.Database)
  getLedger(ctx: Ctx, accountId: string, from: IsoDate, to: IsoDate): LedgerResult
  getTrialBalance(ctx: Ctx, asOf: IsoDate): TrialBalance   // hanya baris tidak nol
}
```

Rumus: saldo akun normal-DEBIT = debit − kredit; normal-CREDIT = kredit − debit. Neraca saldo memakai **selisih bersih**: net = debit − kredit; net > 0 → kolom debit; net < 0 → kolom kredit (|net|). Akun kontra (1502) dengan net kredit otomatis tampil di kolom kredit.

SQL inti `getMovements`:

```sql
SELECT a.id, a.code, a.name, a.account_type, a.normal_balance, a.cash_flow_activity,
       COALESCE(SUM(t.d), 0) AS d, COALESCE(SUM(t.c), 0) AS c
FROM accounts a
LEFT JOIN (
  SELECT jl.account_id, jl.debit AS d, jl.credit AS c
  FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
  WHERE je.business_id = :b AND je.journal_date <= :to
    AND (:from IS NULL OR je.journal_date >= :from)
    AND je.status IN ('POSTED','REVERSED')
    /* excludeSources: AND je.source_module NOT IN (...) */
) t ON t.account_id = a.id
WHERE a.business_id = :b GROUP BY a.id ORDER BY a.code
```

(Gunakan konstanta `COUNTED_JOURNAL` dari `sql.ts` pada klausa status; parameter bernama `better-sqlite3` memakai `@nama`.)

- [ ] **Step 1: Tulis tes** — `tests/accounting/ledger.service.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';

function fixture() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const engine = new AccountingEngine(db);
  const post = (date: string, d: string, c: string, amt: number) => engine.post(
    { businessId: ctx.businessId, date, description: `${d}/${c}`, sourceModule: 'MANUAL' },
    [{ accountId: acc[d], debit: amt, credit: 0 }, { accountId: acc[c], debit: 0, credit: amt }]);
  post('2026-01-02', '1102', '3101', 1_000_000);   // modal
  post('2026-01-05', '1102', '4101', 500_000);     // penjualan
  post('2026-01-10', '6301', '1102', 200_000);     // listrik
  post('2026-01-12', '6501', '1502', 100_000);     // penyusutan
  return { db, ctx, acc, ledger: new LedgerService(db) };
}

describe('LedgerService', () => {
  it('2.1 saldo berjalan akun debit-normal', () => {
    const { ctx, acc, ledger } = fixture();
    const r = ledger.getLedger(ctx, acc['1102'], '2026-01-01', '2026-01-31');
    expect(r.opening).toBe(0);
    expect(r.rows.map((x) => x.balance)).toEqual([1_000_000, 1_500_000, 1_300_000]);
    expect(r.closing).toBe(1_300_000);
  });
  it('saldo awal = mutasi sebelum tanggal awal', () => {
    const { ctx, acc, ledger } = fixture();
    const r = ledger.getLedger(ctx, acc['1102'], '2026-01-05', '2026-01-31');
    expect(r.opening).toBe(1_000_000);
    expect(r.rows).toHaveLength(2);
    expect(r.closing).toBe(1_300_000);
  });
  it('2.2 saldo akun kredit-normal bernilai positif untuk kredit', () => {
    const { ctx, acc, ledger } = fixture();
    expect(ledger.getLedger(ctx, acc['3101'], '2026-01-01', '2026-01-31').closing).toBe(1_000_000);
  });
  it('2.3 neraca saldo seimbang dan akun kontra tampil di kolom kredit', () => {
    const { ctx, ledger } = fixture();
    const tb = ledger.getTrialBalance(ctx, '2026-01-31');
    expect(tb.totalDebit).toBe(1_600_000);
    expect(tb.totalCredit).toBe(1_600_000);
    expect(tb.balanced).toBe(true);
    const kontra = tb.rows.find((r) => r.code === '1502')!;
    expect(kontra).toMatchObject({ debitBalance: 0, creditBalance: 100_000 });
    expect(tb.rows.every((r) => r.debitBalance + r.creditBalance > 0)).toBe(true);
  });
  it('neraca saldo per tanggal lebih awal hanya memuat jurnal sampai tanggal itu', () => {
    const { ctx, ledger } = fixture();
    const tb = ledger.getTrialBalance(ctx, '2026-01-04');
    expect(tb.rows.map((r) => r.code)).toEqual(['1102', '3101']);
    expect(tb.balanced).toBe(true);
  });
  it('getMovements mendukung rentang dan pengecualian sumber', () => {
    const { ctx, db, acc } = fixture();
    const m = getMovements(db, ctx.businessId, '2026-01-05', '2026-01-31');
    expect(m.find((x) => x.accountId === acc['1102'])).toMatchObject({ debit: 500_000, credit: 200_000 });
    const ex = getMovements(db, ctx.businessId, null, '2026-01-31', { excludeSources: ['MANUAL'] });
    expect(ex.every((x) => x.debit === 0 && x.credit === 0)).toBe(true);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** `balances.ts` (SQL di atas; rakit klausa `excludeSources` dengan placeholder `?` dinamis), lalu `ledger.service.ts`: `getLedger` = SELECT akun (NOT_FOUND → `ACCOUNT_NOT_FOUND`), opening dari `getMovements`-gaya query satu akun dengan `journal_date < from`, baris `ORDER BY je.journal_date, je.journal_number, jl.rowid`; `getTrialBalance` = `getMovements(db, ctx.businessId, null, asOf)` → filter net ≠ 0.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(accounting): LedgerService, neraca saldo, getMovements"`

**Verify:** `npx vitest run tests/accounting/ledger.service.test.ts`. **Impacts:** —

---

## T2.5 `ReversalService` 🔴

**Butuh:** T2.3 (paralel dengan T2.4)

**Files:**
- Create: `src/main/services/accounting/reversal.service.ts`
- Test: `tests/accounting/reversal.service.test.ts`

**Interfaces — Produces:**

```ts
export class ReversalService {
  constructor(db: Database.Database, engine?: AccountingEngine)
  reverseJournalEntry(ctx: Ctx, originalJournalId: string, reason: string, reversalDate: IsoDate):
    { originalId: string; reversalId: string; journalNumber: string }
}
```

Aturan (INDEX D-2): jurnal asli → `REVERSED`; jurnal pembalik berstatus `POSTED`, baris debit/kredit tertukar, `source_module` dan `transaction_id` sama dengan asli, deskripsi `Pembalik <nomor asli>: <alasan>`; catat `journal_entry_reversals` (`reversed_by = ctx.userId`) dan `audit_logs` (`REVERSE`/`JOURNAL`). Galat: tidak ditemukan → `NOT_FOUND`; sudah dibalik → `ALREADY_REVERSED`; jurnal ini sendiri adalah pembalik → `NOT_REVERSIBLE`; alasan kosong → `VALIDATION_ERROR`; tanggal pembalikan di periode terkunci → `PERIOD_LOCKED` dan **tidak ada** yang berubah (atomik).

- [ ] **Step 1: Tulis tes** — `tests/accounting/reversal.service.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { PeriodService } from '@main/services/accounting/period.service';
import { ReversalService } from '@main/services/accounting/reversal.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const engine = new AccountingEngine(db);
  const orig = engine.post({ businessId: ctx.businessId, date: '2026-01-10', description: 'TRX-001', sourceModule: 'MANUAL' },
    [{ accountId: acc['1102'], debit: 750_000, credit: 0 }, { accountId: acc['4101'], debit: 0, credit: 750_000 }]);
  return { db, ctx, acc, orig, svc: new ReversalService(db, engine) };
}

describe('ReversalService', () => {
  it('1.3 + INV-5: membalik baris, net nol, tertaut, dan teraudit', () => {
    const { db, ctx, acc, orig, svc } = setup();
    const r = svc.reverseJournalEntry(ctx, orig.id, 'Salah input', '2026-01-11');
    expect(db.prepare('SELECT status FROM journal_entries WHERE id=?').pluck().get(orig.id)).toBe('REVERSED');
    expect(db.prepare('SELECT status FROM journal_entries WHERE id=?').pluck().get(r.reversalId)).toBe('POSTED');
    const lines = db.prepare('SELECT account_id, debit, credit FROM journal_lines WHERE journal_entry_id=? ORDER BY rowid').all(r.reversalId);
    expect(lines).toEqual([{ account_id: acc['1102'], debit: 0, credit: 750_000 }, { account_id: acc['4101'], debit: 750_000, credit: 0 }]);
    const m = getMovements(db, ctx.businessId, null, '2026-01-31');
    for (const code of ['1102', '4101']) {
      const row = m.find((x) => x.code === code)!;
      expect(row.debit - row.credit).toBe(0);
    }
    expect(db.prepare('SELECT COUNT(*) FROM journal_entry_reversals WHERE original_journal_id=? AND reversal_journal_id=?').pluck().get(orig.id, r.reversalId)).toBe(1);
    expect(db.prepare("SELECT COUNT(*) FROM audit_logs WHERE action='REVERSE' AND entity_id=?").pluck().get(orig.id)).toBe(1);
  });
  it('menolak pembalikan ganda dan pembalikan atas jurnal pembalik', () => {
    const { ctx, orig, svc } = setup();
    const r = svc.reverseJournalEntry(ctx, orig.id, 'x', '2026-01-11');
    expectCode(() => svc.reverseJournalEntry(ctx, orig.id, 'lagi', '2026-01-12'), 'ALREADY_REVERSED');
    expectCode(() => svc.reverseJournalEntry(ctx, r.reversalId, 'balik pembalik', '2026-01-12'), 'NOT_REVERSIBLE');
  });
  it('alasan kosong ditolak; jurnal tak dikenal NOT_FOUND', () => {
    const { ctx, orig, svc } = setup();
    expectCode(() => svc.reverseJournalEntry(ctx, orig.id, '  ', '2026-01-11'), 'VALIDATION_ERROR');
    expectCode(() => svc.reverseJournalEntry(ctx, 'tidak-ada', 'x', '2026-01-11'), 'NOT_FOUND');
  });
  it('periode pembalikan terkunci: tidak ada yang berubah', () => {
    const { db, ctx, orig, svc } = setup();
    new PeriodService(db).lock(ctx, '2026-02');
    expectCode(() => svc.reverseJournalEntry(ctx, orig.id, 'x', '2026-02-05'), 'PERIOD_LOCKED');
    expect(db.prepare('SELECT status FROM journal_entries WHERE id=?').pluck().get(orig.id)).toBe('POSTED');
    expect(db.prepare('SELECT COUNT(*) FROM journal_entry_reversals').pluck().get()).toBe(0);
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(1);
  });
  it('jurnal asli di periode terkunci tetap bisa dibalik ke periode terbuka', () => {
    const { db, ctx, orig, svc } = setup();
    new PeriodService(db).lock(ctx, '2026-01');
    expect(() => svc.reverseJournalEntry(ctx, orig.id, 'koreksi', '2026-02-01')).not.toThrow();
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** `reversal.service.ts`:

```ts
import type Database from 'better-sqlite3';
import { AppError } from '@shared/errors';
import type { Ctx, IsoDate, SourceModule } from '@shared/types';
import { newId } from '@main/utils/id';
import { writeAudit } from '@main/utils/audit';
import { AccountingEngine } from './engine.service';

export class ReversalService {
  constructor(private readonly db: Database.Database, private readonly engine: AccountingEngine = new AccountingEngine(db)) {}

  reverseJournalEntry(ctx: Ctx, originalJournalId: string, reason: string, reversalDate: IsoDate) {
    if (!reason.trim()) throw new AppError('VALIDATION_ERROR', 'Alasan pembalikan wajib diisi');
    return this.db.transaction(() => {
      const orig = this.db.prepare('SELECT * FROM journal_entries WHERE id = ? AND business_id = ?').get(originalJournalId, ctx.businessId) as any;
      if (!orig) throw new AppError('NOT_FOUND', 'Jurnal tidak ditemukan');
      if (this.db.prepare('SELECT 1 FROM journal_entry_reversals WHERE reversal_journal_id = ?').get(orig.id)) {
        throw new AppError('NOT_REVERSIBLE', 'Jurnal pembalik tidak dapat dibalik lagi');
      }
      if (orig.status === 'REVERSED' || this.db.prepare('SELECT 1 FROM journal_entry_reversals WHERE original_journal_id = ?').get(orig.id)) {
        throw new AppError('ALREADY_REVERSED', 'Jurnal sudah pernah dibalik');
      }
      const lines = this.db.prepare('SELECT account_id, debit, credit, description FROM journal_lines WHERE journal_entry_id = ? ORDER BY rowid').all(orig.id) as any[];
      const posted = this.engine.post(
        { businessId: ctx.businessId, date: reversalDate, description: `Pembalik ${orig.journal_number}: ${reason.trim()}`,
          sourceModule: orig.source_module as SourceModule, transactionId: orig.transaction_id, createdBy: ctx.userId },
        lines.map((l) => ({ accountId: l.account_id, debit: l.credit, credit: l.debit, description: l.description ?? undefined })));
      this.db.prepare("UPDATE journal_entries SET status = 'REVERSED' WHERE id = ?").run(orig.id);
      this.db.prepare(`INSERT INTO journal_entry_reversals (id, business_id, original_journal_id, reversal_journal_id, reversal_reason, reversed_by)
        VALUES (?, ?, ?, ?, ?, ?)`).run(newId(), ctx.businessId, orig.id, posted.id, reason.trim(), ctx.userId);
      writeAudit(this.db, ctx, 'REVERSE', 'JOURNAL', orig.id, { status: 'POSTED' }, { status: 'REVERSED', reversalId: posted.id, reason: reason.trim() });
      return { originalId: orig.id as string, reversalId: posted.id, journalNumber: posted.journalNumber };
    })();
  }
}
```

(Nama berkas: `reversal.service.ts`.)

- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(accounting): ReversalService jurnal pembalik"`

**Verify:** `npx vitest run tests/accounting/reversal.service.test.ts`. **Impacts:** —

---

## T2.6 Suite invarian + gate cakupan 🟡

**Butuh:** T2.4, T2.5

**Files:**
- Test: `tests/accounting/invariants.test.ts`

Tujuan: bukti INV-1, INV-2, INV-3, INV-5 pada data acak berulang (seed tetap → deterministik). INV-7 sudah di T2.3; INV-4 di T6.2; INV-6 dan INV-8 di T3.3; INV-9 di T8.5.

- [ ] **Step 1: Tulis tes** — `tests/accounting/invariants.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { ReversalService } from '@main/services/accounting/reversal.service';
import type { JournalLineInput } from '@shared/types';
import { createTestDb, makeBusiness } from '../helpers/db';

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('invarian akuntansi pada data acak', () => {
  it('200 jurnal acak + 50 pembalikan tetap memenuhi INV-1/2/3/5', () => {
    const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
    const engine = new AccountingEngine(db); const reversal = new ReversalService(db, engine); const ledger = new LedgerService(db);
    const ids = ['1102', '1201', '4101', '5101', '6301', '3101'].map((c) => acc[c]);
    const r = rng(20260101);
    const pick = () => ids[Math.floor(r() * ids.length)];
    const randomBalanced = (): JournalLineInput[] => {
      const total = 2 + Math.floor(r() * 9_999_998);
      const split = (n: number) => { if (n === 1) return [total]; const a = 1 + Math.floor(r() * (total - 1)); return [a, total - a]; };
      return [
        ...split(1 + Math.floor(r() * 2)).map((v) => ({ accountId: pick(), debit: v, credit: 0 })),
        ...split(1 + Math.floor(r() * 2)).map((v) => ({ accountId: pick(), debit: 0, credit: v }))
      ];
    };
    const posted: string[] = []; const dates = new Map<string, string>();
    for (let i = 0; i < 200; i++) {
      const date = `2026-0${1 + Math.floor(r() * 3)}-${10 + Math.floor(r() * 15)}`;
      const p = engine.post({ businessId: ctx.businessId, date, description: `acak ${i}`, sourceModule: 'MANUAL' }, randomBalanced());
      posted.push(p.id); dates.set(p.id, date);
    }
    const reversed: { orig: string; rev: string }[] = [];
    for (let i = 0; i < 50; i++) {
      const orig = posted[i * 4];
      const res = reversal.reverseJournalEntry(ctx, orig, 'uji', dates.get(orig)!);
      reversed.push({ orig, rev: res.reversalId });
    }
    const q = (sql: string) => db.prepare(sql).pluck().get() as number;
    expect(q('SELECT COUNT(*) FROM (SELECT 1 FROM journal_lines GROUP BY journal_entry_id HAVING SUM(debit) <> SUM(credit))')).toBe(0);   // INV-1
    expect(q('SELECT COUNT(*) FROM (SELECT 1 FROM journal_lines GROUP BY journal_entry_id HAVING COUNT(*) < 2)')).toBe(0);                 // INV-2
    expect(q('SELECT COUNT(*) FROM journal_lines WHERE debit < 0 OR credit < 0')).toBe(0);                                                  // INV-3
    for (const { orig, rev } of reversed) {                                                                                                  // INV-5
      const rows = db.prepare(`SELECT account_id, SUM(debit) - SUM(credit) AS net FROM journal_lines WHERE journal_entry_id IN (?, ?) GROUP BY account_id`).all(orig, rev) as { net: number }[];
      expect(rows.every((x) => x.net === 0)).toBe(true);
    }
    const tb = ledger.getTrialBalance(ctx, '2026-12-31');
    expect(tb.balanced).toBe(true);
    expect(tb.totalDebit).toBe(tb.totalCredit);
  });
});
```

- [ ] **Step 2: Jalankan** — `npx vitest run tests/accounting/invariants.test.ts` → PASS.
- [ ] **Step 3: Commit** — `git add -A && git commit -m "test(accounting): suite invarian acak"`

**Verify:** `npx vitest run tests/accounting/invariants.test.ts`. **Impacts:** —

**Gate T2 (sekali):** `npx vitest run tests/accounting --coverage` lalu `npm run typecheck`. Cakupan baris `src/main/services/accounting/**` wajib ≥ 95%. Bila kurang, tambahkan tes hanya untuk baris yang tidak tercakup (lihat laporan `coverage/`), jangan menurunkan ambang.
