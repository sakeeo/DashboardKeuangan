# T3 — Kas, Rekening & Transaksi Harian

Konteks wajib: INDEX bagian 1–5. Tes di `tests/cash/`. Skema tabel terkait: `financial_accounts`, `transactions`, `transaction_lines` (lihat DDL di `src/main/database/migrations/001_initial_schema.sql`, jangan buka `DATABASES.md`).

Skema zod bersama dibuat per task di `src/shared/schemas/` agar dipakai ulang oleh IPC dan renderer:

```ts
// src/shared/schemas/common.ts  (dibuat di T3.1)
import { z } from 'zod';
export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD');
export const RupiahPositiveSchema = z.number().int().positive();
```

---

## T3.1 `FinancialAccountService` + fixture 🟡

**Butuh:** T2.6

**Files:**
- Create: `src/shared/schemas/common.ts`, `src/shared/schemas/financial-account.ts`
- Create: `src/main/services/financial-account.service.ts`, `tests/helpers/fixtures.ts`
- Test: `tests/cash/financial-account.test.ts`

**Interfaces — Produces:**

```ts
export type AccountKind = 'CASH' | 'BANK' | 'EWALLET';
export interface FinancialAccountRow { id: string; name: string; kind: AccountKind; accountId: string; accountCode: string;
  accountNumber: string | null; bankName: string | null; isActive: boolean; balance: number }
export const CreateFinancialAccountSchema = z.object({ name: z.string().trim().min(1), kind: z.enum(['CASH','BANK','EWALLET']),
  accountNumber: z.string().optional(), bankName: z.string().optional(), existingAccountCode: z.string().regex(/^\d{4}$/).optional() });
export class FinancialAccountService {
  constructor(db: Database.Database, accounts?: AccountService)
  create(ctx: Ctx, input: z.input<typeof CreateFinancialAccountSchema>): FinancialAccountRow
  list(ctx: Ctx, opts?: { includeInactive?: boolean }): FinancialAccountRow[]   // balance = debit - credit akun COA terkait
  getById(ctx: Ctx, id: string): FinancialAccountRow                            // NOT_FOUND
  rename(ctx: Ctx, id: string, name: string): FinancialAccountRow
  deactivate(ctx: Ctx, id: string): void                                        // HAS_OUTSTANDING_BALANCE bila saldo != 0
}
// tests/helpers/fixtures.ts
export function makeCashBank(db, ctx): { kasToko: string; bank: string; ewallet: string }   // id financial_accounts -> COA 1102, 1201, 1203
export function categoryId(db, ctx, name: string): string
```

Aturan `create`: bila `existingAccountCode` diberikan, akun COA itu harus bertipe ASSET dan belum tertaut ke financial account lain (pelanggaran → `VALIDATION_ERROR`). Bila tidak, alokasikan kode bebas berikutnya lewat `AccountService.create` (tipe ASSET, `cashFlowActivity: 'NONE'`): `CASH` rentang 1103–1199, `BANK`/`EWALLET` rentang 1204–1299 (nama akun COA = nama rekening). Rentang habis → `VALIDATION_ERROR`.

- [ ] **Step 1: Tes** — `tests/cash/financial-account.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { AccountingEngine } from '@main/services/accounting/engine.service';
import { FinancialAccountService } from '@main/services/financial-account.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() { const db = createTestDb(); const { ctx, acc } = makeBusiness(db); return { db, ctx, acc, svc: new FinancialAccountService(db) }; }

describe('FinancialAccountService', () => {
  it('menautkan akun COA yang sudah ada dan saldo awal nol', () => {
    const { svc, ctx } = setup();
    const r = svc.create(ctx, { name: 'Kas Toko', kind: 'CASH', existingAccountCode: '1102' });
    expect(r).toMatchObject({ accountCode: '1102', kind: 'CASH', balance: 0, isActive: true });
  });
  it('mengalokasikan kode baru 1204 untuk bank tambahan', () => {
    const { svc, ctx } = setup();
    svc.create(ctx, { name: 'BCA', kind: 'BANK', existingAccountCode: '1201' });
    expect(svc.create(ctx, { name: 'BRI', kind: 'BANK', bankName: 'BRI' }).accountCode).toBe('1204');
  });
  it('menolak akun non-ASSET dan akun yang sudah tertaut', () => {
    const { svc, ctx } = setup();
    expectCode(() => svc.create(ctx, { name: 'X', kind: 'CASH', existingAccountCode: '4101' }), 'VALIDATION_ERROR');
    svc.create(ctx, { name: 'Kas', kind: 'CASH', existingAccountCode: '1102' });
    expectCode(() => svc.create(ctx, { name: 'Kas 2', kind: 'CASH', existingAccountCode: '1102' }), 'VALIDATION_ERROR');
  });
  it('list menampilkan saldo dari jurnal dan deactivate menolak saldo tidak nol', () => {
    const { db, svc, ctx, acc } = setup();
    const fa = svc.create(ctx, { name: 'Kas', kind: 'CASH', existingAccountCode: '1102' });
    new AccountingEngine(db).post({ businessId: ctx.businessId, date: '2026-01-02', description: 'modal', sourceModule: 'MANUAL' },
      [{ accountId: acc['1102'], debit: 100_000, credit: 0 }, { accountId: acc['3101'], debit: 0, credit: 100_000 }]);
    expect(svc.list(ctx)[0].balance).toBe(100_000);
    expectCode(() => svc.deactivate(ctx, fa.id), 'HAS_OUTSTANDING_BALANCE');
    const kosong = svc.create(ctx, { name: 'Bank Kosong', kind: 'BANK', existingAccountCode: '1202' });
    svc.deactivate(ctx, kosong.id);
    expect(svc.list(ctx).some((r) => r.id === kosong.id)).toBe(false);
    expect(svc.list(ctx, { includeInactive: true }).some((r) => r.id === kosong.id)).toBe(true);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.**
- [ ] **Step 3: Implementasi.** Query saldo (satu SQL untuk semua rekening):

```sql
SELECT fa.*, a.code AS account_code,
  COALESCE((SELECT SUM(jl.debit) - SUM(jl.credit) FROM journal_lines jl JOIN journal_entries je ON je.id = jl.journal_entry_id
            WHERE jl.account_id = fa.account_id AND je.business_id = fa.business_id AND je.status IN ('POSTED','REVERSED')), 0) AS balance
FROM financial_accounts fa JOIN accounts a ON a.id = fa.account_id
WHERE fa.business_id = ? AND (? = 1 OR fa.is_active = 1) ORDER BY a.code
```

  Pengalokasi kode: ambil kode terpakai di rentang, pilih angka terkecil yang belum ada. `fixtures.ts`: `makeCashBank` memanggil `create` tiga kali (`1102` CASH "Kas Toko", `1201` BANK "BCA", `1203` EWALLET "GoPay") dan mengembalikan id; `categoryId` = `SELECT id FROM categories WHERE business_id=? AND name=?` (nama sesuai seed T1.4, mis. `'Penjualan barang'`, `'Listrik, air & internet'`).
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(cash): FinancialAccountService dan fixture"`

**Verify:** `npx vitest run tests/cash/financial-account.test.ts`. **Impacts:** —

---

## T3.2 `OpeningBalanceService` 🟡

**Butuh:** T3.1

**Files:**
- Create: `src/shared/schemas/opening-balance.ts`, `src/main/services/opening-balance.service.ts`
- Test: `tests/cash/opening-balance.test.ts`

**Interfaces — Produces:**

```ts
export const OpeningBalanceSchema = z.object({ date: IsoDateSchema,
  assets: z.array(z.object({ accountId: z.string(), amount: RupiahPositiveSchema })).min(1),
  liabilities: z.array(z.object({ accountId: z.string(), amount: RupiahPositiveSchema })).default([]),
  equity: z.array(z.object({ accountId: z.string(), amount: RupiahPositiveSchema })).min(1) });
export function suggestEquity(assetTotal: number, liabilityTotal: number): number;   // assetTotal - liabilityTotal (bisa <= 0)
export class OpeningBalanceService {
  constructor(db: Database.Database, engine?: AccountingEngine)
  post(ctx: Ctx, input: z.input<typeof OpeningBalanceSchema>): { transactionId: string; journalId: string }
  exists(ctx: Ctx): boolean
}
```

Aturan: akun di `assets` harus bertipe ASSET, `liabilities` LIABILITY, `equity` EQUITY (selain itu `VALIDATION_ERROR`). Total aset ≠ total liabilitas + ekuitas → `OPENING_BALANCE_UNBALANCED` (`details {assets, liabilitiesPlusEquity, diff}`) dan tidak ada yang tersimpan. Sudah ada transaksi `OPENING_BALANCE` berstatus `POSTED` → `OPENING_BALANCE_EXISTS`. Jurnal: aset → debit; liabilitas dan ekuitas → kredit; `transactions.transaction_type='OPENING_BALANCE'`, `total_amount` = total aset, nomor `TRX-…` (`nextNumber`), `idempotency_key = 'OPENING'`, `source_module='TRANSACTION'`, deskripsi `Saldo awal`.

- [ ] **Step 1: Tes** — `tests/cash/opening-balance.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { OpeningBalanceService, suggestEquity } from '@main/services/opening-balance.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const input = (equity = 22_000_000) => ({ date: '2026-01-01',
    assets: [{ accountId: acc['1102'], amount: 5_000_000 }, { accountId: acc['1201'], amount: 20_000_000 }],
    liabilities: [{ accountId: acc['2101'], amount: 3_000_000 }],
    equity: [{ accountId: acc['3101'], amount: equity }] });
  return { db, ctx, acc, input, svc: new OpeningBalanceService(db) };
}

describe('OpeningBalanceService', () => {
  it('suggestEquity = aset - liabilitas', () => { expect(suggestEquity(25_000_000, 3_000_000)).toBe(22_000_000); });
  it('menyimpan saldo awal seimbang sebagai satu jurnal 4 baris', () => {
    const { db, ctx, input, svc } = setup();
    const r = svc.post(ctx, input());
    expect(db.prepare('SELECT COUNT(*) FROM journal_lines WHERE journal_entry_id=?').pluck().get(r.journalId)).toBe(4);
    expect(db.prepare('SELECT transaction_type FROM transactions WHERE id=?').pluck().get(r.transactionId)).toBe('OPENING_BALANCE');
    expect(new LedgerService(db).getTrialBalance(ctx, '2026-01-31').balanced).toBe(true);
    expect(svc.exists(ctx)).toBe(true);
  });
  it('menolak saldo awal timpang tanpa menyimpan', () => {
    const { db, ctx, input, svc } = setup();
    try { svc.post(ctx, input(21_000_000)); throw new Error('harus gagal'); } catch (e: any) {
      expect(e.code).toBe('OPENING_BALANCE_UNBALANCED');
      expect(e.details).toEqual({ assets: 25_000_000, liabilitiesPlusEquity: 24_000_000, diff: 1_000_000 });
    }
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(0);
    expect(db.prepare('SELECT COUNT(*) FROM transactions').pluck().get()).toBe(0);
  });
  it('menolak saldo awal kedua dan akun bertipe salah', () => {
    const { ctx, acc, input, svc } = setup();
    svc.post(ctx, input());
    expectCode(() => svc.post(ctx, input()), 'OPENING_BALANCE_EXISTS');
  });
  it('menolak akun bertipe salah pada kelompok aset', () => {
    const { ctx, acc, input, svc } = setup();
    expectCode(() => svc.post(ctx, { ...input(), assets: [{ accountId: acc['4101'], amount: 25_000_000 }] }), 'VALIDATION_ERROR');
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** — dalam `db.transaction`: cek `exists` → muat tipe akun (`SELECT id, account_type FROM accounts WHERE business_id=? AND id IN (...)`) → hitung total → INSERT `transactions` (status `POSTED`, `journal_entry_id` NULL) → `engine.post({... sourceModule:'TRANSACTION', transactionId})` → UPDATE `transactions.journal_entry_id` → INSERT `transaction_lines` satu per entri input → `writeAudit('CREATE','TRANSACTION')`.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(cash): OpeningBalanceService"`

**Verify:** `npx vitest run tests/cash/opening-balance.test.ts`. **Impacts:** —

---

## T3.3 `TransactionService.create` (masuk / keluar / transfer) 🔴

**Butuh:** T3.1 (paralel dengan T3.2)

**Files:**
- Create: `src/shared/schemas/transaction.ts`, `src/main/services/transaction.service.ts`
- Test: `tests/cash/transaction.create.test.ts`

**Interfaces — Produces:**

```ts
const common = { date: IsoDateSchema, amount: RupiahPositiveSchema, description: z.string().max(200).optional(),
  referenceNumber: z.string().max(60).optional(), idempotencyKey: z.string().min(8) };
export const CreateTransactionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('INCOME'),  ...common, categoryId: z.string(), financialAccountId: z.string() }),
  z.object({ type: z.literal('EXPENSE'), ...common, categoryId: z.string(), financialAccountId: z.string() }),
  z.object({ type: z.literal('TRANSFER'), ...common, fromFinancialAccountId: z.string(), toFinancialAccountId: z.string() })
]);
export type CreateTransactionInput = z.input<typeof CreateTransactionSchema>;
export interface CategoryRow { id: string; name: string; type: 'INCOME' | 'EXPENSE'; accountId: string }
export function buildJournalLines(kind: 'INCOME' | 'EXPENSE' | 'TRANSFER', amount: number,
  a: { cashAccountId: string; counterAccountId: string }): JournalLineInput[];
export class TransactionService {
  constructor(db: Database.Database, engine?: AccountingEngine, reversal?: ReversalService)
  create(ctx: Ctx, input: CreateTransactionInput): { transactionId: string; journalId: string; transactionNumber: string; deduplicated: boolean }
  listCategories(ctx: Ctx, type?: 'INCOME' | 'EXPENSE'): CategoryRow[]
}
```

Aturan jurnal (`buildJournalLines`, fungsi murni):
- INCOME: Debit `cashAccountId` (COA rekening), Kredit `counterAccountId` (akun kategori).
- EXPENSE: Debit `counterAccountId` (akun kategori), Kredit `cashAccountId`.
- TRANSFER: Debit akun COA rekening tujuan (`counterAccountId`), Kredit akun COA rekening sumber (`cashAccountId`).

Alur `create` dalam `db.transaction`: (1) parse zod; (2) bila `idempotencyKey` sudah ada untuk bisnis ini → kembalikan transaksi lama dengan `deduplicated: true` tanpa menulis apa pun (INV-8); (3) muat rekening/kategori (aktif; kategori bertipe cocok → `CATEGORY_TYPE_MISMATCH`; transfer dengan rekening sama → `SAME_ACCOUNT_TRANSFER`; tidak ada → `NOT_FOUND`); (4) INSERT `transactions` (`status='POSTED'`, `journal_entry_id` NULL, nomor `TRX-YYYYMM-NNNN`, `description` bawaan = nama kategori / `Pindah uang`); (5) `engine.post(... sourceModule:'TRANSACTION', transactionId)`; (6) UPDATE `transactions.journal_entry_id`; (7) INSERT satu `transaction_lines` (akun lawan); (8) `writeAudit('CREATE','TRANSACTION')`. Periode terkunci → `PERIOD_LOCKED` dan tidak ada baris tersisa.

- [ ] **Step 1: Tes** — `tests/cash/transaction.create.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { TransactionService } from '@main/services/transaction.service';
import { PeriodService } from '@main/services/accounting/period.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { categoryId, makeCashBank } from '../helpers/fixtures';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db);
  const fa = makeCashBank(db, ctx); const svc = new TransactionService(db);
  const lines = (journalId: string) => db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(journalId);
  return { db, ctx, acc, fa, svc, lines };
}
const base = { date: '2026-01-10', amount: 1_000_000 };

describe('TransactionService.create', () => {
  it('1.1 pemasukan tunai: Debit Kas Toko, Kredit Penjualan; tertaut ke jurnal', () => {
    const { db, ctx, fa, svc, lines } = setup();
    const r = svc.create(ctx, { type: 'INCOME', ...base, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'key-0001-aaaa' });
    expect(r.transactionNumber).toBe('TRX-202601-0001');
    expect(lines(r.journalId)).toEqual([{ code: '1102', debit: 1_000_000, credit: 0 }, { code: '4101', debit: 0, credit: 1_000_000 }]);
    expect(db.prepare('SELECT journal_entry_id FROM transactions WHERE id=?').pluck().get(r.transactionId)).toBe(r.journalId);
  });
  it('pengeluaran: Debit Beban Listrik, Kredit Bank', () => {
    const { db, ctx, fa, svc, lines } = setup();
    const r = svc.create(ctx, { type: 'EXPENSE', ...base, amount: 500_000, categoryId: categoryId(db, ctx, 'Listrik, air & internet'), financialAccountId: fa.bank, idempotencyKey: 'key-0002-aaaa' });
    expect(lines(r.journalId)).toEqual([{ code: '6301', debit: 500_000, credit: 0 }, { code: '1201', debit: 0, credit: 500_000 }]);
  });
  it('INV-6: transfer tidak menyentuh pendapatan/beban', () => {
    const { db, ctx, fa, svc, lines } = setup();
    const r = svc.create(ctx, { type: 'TRANSFER', ...base, amount: 2_000_000, fromFinancialAccountId: fa.bank, toFinancialAccountId: fa.kasToko, idempotencyKey: 'key-0003-aaaa' });
    expect(lines(r.journalId)).toEqual([{ code: '1102', debit: 2_000_000, credit: 0 }, { code: '1201', debit: 0, credit: 2_000_000 }]);
    const pl = getMovements(db, ctx.businessId, null, '2026-12-31').filter((m) => m.type === 'REVENUE' || m.type === 'EXPENSE');
    expect(pl.every((m) => m.debit === 0 && m.credit === 0)).toBe(true);
  });
  it('INV-8: idempotencyKey sama tidak menggandakan transaksi maupun jurnal', () => {
    const { db, ctx, fa, svc } = setup();
    const input = { type: 'INCOME' as const, ...base, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'key-dup-0001' };
    const a = svc.create(ctx, input); const b = svc.create(ctx, input);
    expect(b).toMatchObject({ deduplicated: true, transactionId: a.transactionId, journalId: a.journalId });
    expect(db.prepare('SELECT COUNT(*) FROM transactions').pluck().get()).toBe(1);
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(1);
  });
  it('menolak kategori bertipe salah dan transfer ke rekening yang sama', () => {
    const { db, ctx, fa, svc } = setup();
    expectCode(() => svc.create(ctx, { type: 'INCOME', ...base, categoryId: categoryId(db, ctx, 'Promosi'), financialAccountId: fa.kasToko, idempotencyKey: 'key-0004-aaaa' }), 'CATEGORY_TYPE_MISMATCH');
    expectCode(() => svc.create(ctx, { type: 'TRANSFER', ...base, fromFinancialAccountId: fa.bank, toFinancialAccountId: fa.bank, idempotencyKey: 'key-0005-aaaa' }), 'SAME_ACCOUNT_TRANSFER');
  });
  it('menolak nominal nol, negatif, dan pecahan (zod)', () => {
    const { db, ctx, fa, svc } = setup();
    for (const amount of [0, -5, 10.5]) {
      expect(() => svc.create(ctx, { type: 'INCOME', date: '2026-01-10', amount, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'key-0006-aaaa' })).toThrow();
    }
  });
  it('periode terkunci: PERIOD_LOCKED dan tidak ada baris tersisa', () => {
    const { db, ctx, fa, svc } = setup();
    new PeriodService(db).lock(ctx, '2026-01');
    expectCode(() => svc.create(ctx, { type: 'INCOME', ...base, categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.kasToko, idempotencyKey: 'key-0007-aaaa' }), 'PERIOD_LOCKED');
    expect(db.prepare('SELECT COUNT(*) FROM transactions').pluck().get()).toBe(0);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.**
- [ ] **Step 3: Implementasi** `buildJournalLines` murni:

```ts
export function buildJournalLines(kind: 'INCOME' | 'EXPENSE' | 'TRANSFER', amount: number,
  a: { cashAccountId: string; counterAccountId: string }): JournalLineInput[] {
  return kind === 'INCOME'
    ? [{ accountId: a.cashAccountId, debit: amount, credit: 0 }, { accountId: a.counterAccountId, debit: 0, credit: amount }]
    : [{ accountId: a.counterAccountId, debit: amount, credit: 0 }, { accountId: a.cashAccountId, debit: 0, credit: amount }];
}
```

  Lalu `TransactionService.create` sesuai alur di atas (muat rekening lewat `FinancialAccountService.getById`, kategori lewat `SELECT * FROM categories WHERE business_id=? AND id=? AND is_active=1`).
- [ ] **Step 4: Jalankan** — PASS (7 tes). **Step 5: Commit** — `git add -A && git commit -m "feat(cash): TransactionService.create masuk/keluar/transfer"`

**Verify:** `npx vitest run tests/cash/transaction.create.test.ts`. **Impacts:** —

---

## T3.4 `TransactionService.reverse` + `list` 🟡

**Butuh:** T3.3

**Files:**
- Modify: `src/main/services/transaction.service.ts`
- Test: `tests/cash/transaction.reverse-list.test.ts`

**Interfaces — Produces:**

```ts
export interface TransactionFilter { from?: IsoDate; to?: IsoDate; type?: 'INCOME'|'EXPENSE'|'TRANSFER'|'CAPITAL'|'DRAWING'|'OPENING_BALANCE';
  financialAccountId?: string; status?: 'POSTED'|'REVERSED'; q?: string; limit?: number; offset?: number }  // limit bawaan 50
export interface TransactionListRow { id: string; number: string; type: string; date: IsoDate; description: string | null;
  amount: number; status: string; accountLabel: string }   // transfer: "Bank → Kas"; lainnya nama rekening
// pada TransactionService
reverse(ctx: Ctx, transactionId: string, reason: string, today: IsoDate): { reversalJournalId: string }
list(ctx: Ctx, filter?: TransactionFilter): { rows: TransactionListRow[]; total: number }
```

Aturan `reverse`: transaksi harus `POSTED` (selain itu `INVALID_DOCUMENT_STATE`); tipe `OPENING_BALANCE` → `NOT_REVERSIBLE`; panggil `ReversalService.reverseJournalEntry(ctx, journalEntryId, reason, today)`; set `transactions.status='REVERSED'`; audit `REVERSE`/`TRANSACTION`. `list`: urut `transaction_date DESC, transaction_number DESC`; `q` mencocokkan `description` atau `transaction_number` (`LIKE %q%`, escape `%`/`_`); filter `financialAccountId` memakai `EXISTS` pada `journal_lines.account_id = financial_accounts.account_id` untuk jurnal transaksi itu.

- [ ] **Step 1: Tes** — `tests/cash/transaction.reverse-list.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { TransactionService } from '@main/services/transaction.service';
import { OpeningBalanceService } from '@main/services/opening-balance.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { categoryId, makeCashBank } from '../helpers/fixtures';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const fa = makeCashBank(db, ctx); const svc = new TransactionService(db);
  const jual = svc.create(ctx, { type: 'INCOME', date: '2026-01-05', amount: 4_500_000, description: 'Penjualan grosir', categoryId: categoryId(db, ctx, 'Penjualan barang'), financialAccountId: fa.bank, idempotencyKey: 'k-0000001' });
  const listrik = svc.create(ctx, { type: 'EXPENSE', date: '2026-01-06', amount: 750_000, categoryId: categoryId(db, ctx, 'Listrik, air & internet'), financialAccountId: fa.kasToko, idempotencyKey: 'k-0000002' });
  const pindah = svc.create(ctx, { type: 'TRANSFER', date: '2026-01-07', amount: 1_000_000, fromFinancialAccountId: fa.bank, toFinancialAccountId: fa.ewallet, idempotencyKey: 'k-0000003' });
  return { db, ctx, acc, fa, svc, jual, listrik, pindah };
}

describe('TransactionService.reverse', () => {
  it('membalik transaksi: status REVERSED dan dampak akun net nol', () => {
    const { db, ctx, svc, listrik } = setup();
    svc.reverse(ctx, listrik.transactionId, 'Salah catat', '2026-01-08');
    expect(db.prepare('SELECT status FROM transactions WHERE id=?').pluck().get(listrik.transactionId)).toBe('REVERSED');
    const beban = getMovements(db, ctx.businessId, null, '2026-01-31').find((m) => m.code === '6301')!;
    expect(beban.debit - beban.credit).toBe(0);
  });
  it('menolak pembalikan ganda dan saldo awal', () => {
    const { db, ctx, acc, svc, listrik } = setup();
    svc.reverse(ctx, listrik.transactionId, 'x', '2026-01-08');
    expectCode(() => svc.reverse(ctx, listrik.transactionId, 'lagi', '2026-01-09'), 'INVALID_DOCUMENT_STATE');
    const ob = new OpeningBalanceService(db).post(ctx, { date: '2026-01-01', assets: [{ accountId: acc['1102'], amount: 100 }], equity: [{ accountId: acc['3101'], amount: 100 }] });
    expectCode(() => svc.reverse(ctx, ob.transactionId, 'x', '2026-01-09'), 'NOT_REVERSIBLE');
  });
});

describe('TransactionService.list', () => {
  it('mengurutkan terbaru dahulu dengan label rekening (transfer: asal → tujuan)', () => {
    const { ctx, svc } = setup();
    const { rows, total } = svc.list(ctx);
    expect(total).toBe(3);
    expect(rows.map((r) => r.date)).toEqual(['2026-01-07', '2026-01-06', '2026-01-05']);
    expect(rows[0].accountLabel).toBe('BCA → GoPay');
  });
  it('memfilter tipe, rekening, pencarian, status, dan memaginasi', () => {
    const { ctx, fa, svc, listrik } = setup();
    expect(svc.list(ctx, { type: 'INCOME' }).rows).toHaveLength(1);
    expect(svc.list(ctx, { financialAccountId: fa.kasToko }).rows.map((r) => r.type)).toEqual(['EXPENSE']);
    expect(svc.list(ctx, { q: 'grosir' }).rows).toHaveLength(1);
    expect(svc.list(ctx, { limit: 2, offset: 0 })).toMatchObject({ total: 3 });
    expect(svc.list(ctx, { limit: 2, offset: 2 }).rows).toHaveLength(1);
    svc.reverse(ctx, listrik.transactionId, 'x', '2026-01-08');
    expect(svc.list(ctx, { status: 'REVERSED' }).rows).toHaveLength(1);
    expect(svc.list(ctx, { from: '2026-01-06', to: '2026-01-06' }).rows).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** — `accountLabel`: ambil nama `financial_accounts` yang `account_id`-nya muncul pada baris jurnal transaksi; untuk TRANSFER urutan = sisi kredit (asal) → sisi debit (tujuan), dipisah `' → '`.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(cash): reverse dan list transaksi"`

**Verify:** `npx vitest run tests/cash/transaction.reverse-list.test.ts`. **Impacts:** `tests/cash/transaction.create.test.ts` (hanya bila `create` ikut berubah).

---

## T3.5 Rekonsiliasi (migrasi 003 + service) 🟡

**Butuh:** T3.1 (paralel dengan T3.2–T3.4)

**Files:**
- Create: `src/main/database/migrations/003_reconciliation.sql`, `src/main/services/reconciliation.service.ts`
- Modify: `tests/database/schema.test.ts` (jumlah tabel 26 → 27)
- Test: `tests/cash/reconciliation.test.ts`

`003_reconciliation.sql` (INDEX D-11; `journal_lines` immutable sehingga penanda di tabel terpisah):

```sql
CREATE TABLE IF NOT EXISTS reconciliation_marks (
  journal_line_id TEXT PRIMARY KEY,
  financial_account_id TEXT NOT NULL,
  cleared_at TEXT NOT NULL DEFAULT (datetime('now')),
  cleared_by TEXT,
  FOREIGN KEY (journal_line_id) REFERENCES journal_lines(id) ON DELETE RESTRICT,
  FOREIGN KEY (financial_account_id) REFERENCES financial_accounts(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_recon_account ON reconciliation_marks(financial_account_id);
```

**Interfaces — Produces:**

```ts
export interface StatementRow { lineId: string; date: IsoDate; journalNumber: string; description: string; debit: number; credit: number; cleared: boolean }
export class ReconciliationService {
  constructor(db: Database.Database)
  getStatement(ctx: Ctx, financialAccountId: string, from: IsoDate, to: IsoDate): StatementRow[]
  mark(ctx: Ctx, financialAccountId: string, lineIds: string[]): void      // idempoten; baris harus milik akun COA rekening tsb, else VALIDATION_ERROR
  unmark(ctx: Ctx, financialAccountId: string, lineIds: string[]): void
  summary(ctx: Ctx, financialAccountId: string, statementBalance: number, asOf: IsoDate):
    { bookBalance: number; clearedBalance: number; difference: number }   // difference = statementBalance - clearedBalance
}
```

- [ ] **Step 1: Tes** — `tests/cash/reconciliation.test.ts`. Fixture: bank menerima Penjualan 4.500.000 (01-05) dan membayar Listrik 750.000 (01-06). Kasus: (a) `getStatement` memuat 2 baris `cleared=false`; (b) `mark` baris pertama → `cleared=true`; ulang `mark` tidak error; (c) `summary(statementBalance=4_500_000)`: `bookBalance=3_750_000`, `clearedBalance=4_500_000`, `difference=0`; (d) `mark` id baris milik akun lain → `VALIDATION_ERROR`; (e) `unmark` mengembalikan `cleared=false`.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** (saldo diurus dengan `debit - credit` karena rekening bersaldo normal debit; hanya jurnal `COUNTED_JOURNAL`).
- [ ] **Step 4: Ubah tes skema** — `tests/database/schema.test.ts`: ganti `toBe(26)` → `toBe(27)` dan judul tes "27 tabel". Jalankan keduanya.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat(cash): rekonsiliasi manual"`

**Verify:** `npx vitest run tests/cash/reconciliation.test.ts tests/database/schema.test.ts`. **Impacts:** `tests/ipc/router.test.ts` (versi skema dinamis; tidak perlu dijalankan ulang).

---

## T3.6 Container service, IPC domain T3, UI kit bersama 🟡

**Butuh:** T3.2, T3.4, T3.5

**Files:**
- Create: `src/main/services/container.ts`, `src/main/context.ts`, `src/main/utils/clock.ts`
- Create: `src/shared/ipc/cash.ts`, `src/main/ipc/cash.ipc.ts`
- Modify: `src/shared/ipc/index.ts` (tambah `...cashApi`), `src/main/index.ts` (panggil `registerCash`)
- Create (UI kit): `src/renderer/src/lib/amount-input.ts`, `components/shared/CurrencyInput.tsx`, `ChipGroup.tsx`, `Toast.tsx`, `ConfirmDialog.tsx`, `StatusBadge.tsx`
- Test: `tests/cash/ipc.test.ts`, `tests/renderer/ui-kit.test.tsx`

**Interfaces — Produces:**

```ts
// container.ts — fase berikutnya hanya MENAMBAH properti
export function createServices(db: Database.Database) {
  const periods = new PeriodService(db); const engine = new AccountingEngine(db, periods);
  const reversal = new ReversalService(db, engine); const accounts = new AccountService(db);
  return { periods, engine, reversal, accounts, ledger: new LedgerService(db), business: new BusinessService(db),
    financial: new FinancialAccountService(db, accounts), opening: new OpeningBalanceService(db, engine),
    transactions: new TransactionService(db, engine, reversal), reconciliation: new ReconciliationService(db) };
}
export type Services = ReturnType<typeof createServices>;
// context.ts
export function currentCtx(db: Database.Database): Ctx | null;   // bisnis pertama + user tertua; null sebelum setup
export function requireCtx(db: Database.Database): Ctx;          // NOT_FOUND 'Usaha belum disiapkan'
// clock.ts
export function todayLocal(): IsoDate;                           // tanggal lokal komputer, 'YYYY-MM-DD'
```

Kanal (`cashApi`, semua dengan skema zod dari task sebelumnya): `business:getProfile`, `business:setup` (`SetupBusinessSchema` → `{ businessId }`), `business:completeSetup`, `coa:getAccounts`, `category:list` (`{type?}`), `financialAccount:list`, `financialAccount:create`, `financialAccount:deactivate`, `openingBalance:post`, `transaction:create`, `transaction:reverse` (`{ id, reason }`; `today = todayLocal()`), `transaction:list`, `reconciliation:statement`, `reconciliation:mark`, `reconciliation:unmark`, `reconciliation:summary`.

- [ ] **Step 1: Tes IPC** — `tests/cash/ipc.test.ts` memakai `fakeRegistrar` (salin 6 baris dari `tests/ipc/router.test.ts`). Alur: panggil `transaction:list` sebelum setup → `error.code === 'NOT_FOUND'`; `business:setup` → sukses; `financialAccount:create` (`existingAccountCode:'1102'`); `category:list {type:'INCOME'}` → memuat `Penjualan barang`; `transaction:create` INCOME 100000 → sukses; `transaction:list` → `total 1`; payload tidak valid (`amount: -5`) → `VALIDATION_ERROR`; `transaction:reverse` → status `REVERSED`.
- [ ] **Step 2: Implementasi service/IPC.** `registerCash(register, services, db)`; tiap handler memanggil `requireCtx(db)`. Daftarkan `createRouter` + `registerCash` di `main/index.ts` memakai `createServices(db)`.
- [ ] **Step 3: Tes UI kit** — `tests/renderer/ui-kit.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { formatThousands, parseAmount } from '@renderer/lib/amount-input';
import { CurrencyInput } from '@renderer/components/shared/CurrencyInput';
import { ChipGroup } from '@renderer/components/shared/ChipGroup';

describe('amount-input', () => {
  it('memformat ribuan dan mengurai angka', () => {
    expect(formatThousands('1500000')).toBe('1.500.000');
    expect(formatThousands('abc')).toBe('');
    expect(parseAmount('1.500.000')).toBe(1_500_000);
  });
});
describe('CurrencyInput', () => {
  it('mengetik 1500000 menampilkan 1.500.000 dan memanggil onChange dengan angka', async () => {
    const onChange = vi.fn();
    render(<CurrencyInput label="Berapa jumlahnya?" value={0} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('Berapa jumlahnya?'), '1500000');
    expect(onChange).toHaveBeenLastCalledWith(1_500_000);
  });
  it('menampilkan pesan error dengan role alert', () => {
    render(<CurrencyInput label="Jumlah" value={0} onChange={() => {}} error="Isi jumlah uang lebih dari 0." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Isi jumlah uang lebih dari 0.');
  });
});
describe('ChipGroup', () => {
  it('menandai pilihan dengan aria-pressed dan memanggil onChange', async () => {
    const onChange = vi.fn();
    render(<ChipGroup ariaLabel="Untuk apa?" items={[{ value: 'a', label: 'Satu' }, { value: 'b', label: 'Dua' }]} value="a" onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Satu' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Dua' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});
```

- [ ] **Step 4: Implementasi UI kit** meniru gaya `docs/mockups/dashboard2.html` (kelas `.amount`, `.chip`, `.toast`): `CurrencyInput` (input `inputMode="numeric"`, awalan "Rp", tinggi 68px, font Fira Code 30px, `aria-describedby` ke pesan error), `ChipGroup` (tombol tinggi 40px, `aria-pressed`), `Toast` (store zustand `useToast.show(message, { undo? })`, hilang otomatis 5 detik, tombol "Batalkan"), `ConfirmDialog` (`role="dialog" aria-modal`, Esc menutup), `StatusBadge` (huruf kapital, jarak huruf 0.5px; varian `success|warning|error|info`).
- [ ] **Step 5: Jalankan** — `npx vitest run tests/cash/ipc.test.ts tests/renderer/ui-kit.test.tsx` → PASS.
- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: container service, ipc kas/transaksi, ui kit"`

**Verify:** `npx vitest run tests/cash/ipc.test.ts tests/renderer/ui-kit.test.tsx`. **Impacts:** `tests/ipc/router.test.ts` (karena `src/shared/ipc/index.ts` berubah) — jalankan sekali.

---

## T3.7 UI Onboarding 🟡

**Butuh:** T3.6

**Files:**
- Create: `src/renderer/src/lib/onboarding.ts`, `src/renderer/src/pages/OnboardingPage.tsx`, `src/renderer/src/AppGate.tsx`
- Modify: `src/renderer/src/main.tsx` (render `<AppGate />` yang membungkus `<App />`; **jangan** ubah `App.tsx` agar tes T1.6 tetap valid)
- Test: `tests/renderer/onboarding.test.ts`, `tests/renderer/onboarding-page.test.tsx`

**Interfaces — Produces:**

```ts
export interface OpeningDraft { assets: { accountId: string; amount: number }[]; liabilities: { accountId: string; amount: number }[]; equityOverride?: number }
export function computeOpening(d: OpeningDraft): { assetTotal: number; liabilityTotal: number; equity: number; diff: number; ok: boolean };
// equity bawaan = assetTotal - liabilityTotal; diff = assetTotal - (liabilityTotal + equity); ok = equity > 0 && diff === 0
```

Alur 4 langkah (PRD §5.1; bahasa owner, acuan visual `dashboard2.html`): **1 Profil usaha** (nama, jenis usaha, bulan awal tahun buku) → **2 Tempat uang Anda** (pilih Kas di toko, Kas kecil, rekening bank dengan nama, dompet digital) → **3 Uang awal & utang awal** (isi jumlah tiap tempat uang; utang ke pemasok opsional; kartu penjelas "Modal awal otomatis = uang dikurangi utang" dengan `computeOpening`; tombol Simpan nonaktif bila `ok=false`) → **4 Selesai** ("Usaha Anda siap dipakai", tombol menuju Beranda). Urutan panggilan IPC saat menyimpan: `business:setup` → `financialAccount:create` (per tempat uang; kas toko = `existingAccountCode:'1102'`, kas kecil `'1101'`, bank pertama `'1201'`, e-wallet pertama `'1203'`, sisanya tanpa `existingAccountCode`) → `openingBalance:post` (ekuitas ke akun `3101`, utang ke `2101`) → `business:completeSetup`. `AppGate` memanggil `business:getProfile`; `null` atau `isSetupCompleted=false` → `OnboardingPage`, selain itu `<App />`.

- [ ] **Step 1: Tes logika** — `tests/renderer/onboarding.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { computeOpening } from '@renderer/lib/onboarding';

describe('computeOpening', () => {
  it('menurunkan modal awal = aset - utang dan dinyatakan ok', () => {
    const r = computeOpening({ assets: [{ accountId: 'a', amount: 5_000_000 }, { accountId: 'b', amount: 20_000_000 }], liabilities: [{ accountId: 'c', amount: 3_000_000 }] });
    expect(r).toEqual({ assetTotal: 25_000_000, liabilityTotal: 3_000_000, equity: 22_000_000, diff: 0, ok: true });
  });
  it('tidak ok bila utang melebihi aset (modal <= 0)', () => {
    expect(computeOpening({ assets: [{ accountId: 'a', amount: 1_000 }], liabilities: [{ accountId: 'c', amount: 2_000 }] }).ok).toBe(false);
  });
  it('override ekuitas yang tidak pas menghasilkan diff dan tidak ok', () => {
    const r = computeOpening({ assets: [{ accountId: 'a', amount: 10_000 }], liabilities: [], equityOverride: 9_000 });
    expect(r).toMatchObject({ diff: 1_000, ok: false });
  });
});
```

- [ ] **Step 2: Tes halaman** — `tests/renderer/onboarding-page.test.tsx` (jsdom): mock `window.api.invoke` sebagai fungsi yang menjawab `{ success: true, data: ... }` per kanal (`business:setup` → `{businessId:'b'}`, `coa:getAccounts` → daftar 30 akun ringkas). Isi nama usaha "Toko Berkah", pilih Kas di toko + satu bank "BCA", isi saldo kas 5.000.000 dan bank 20.000.000, utang 3.000.000, klik Simpan. Assert urutan kanal yang dipanggil persis: `['business:setup','financialAccount:create','financialAccount:create','openingBalance:post','business:completeSetup']` (+ pemanggilan baca seperti `coa:getAccounts` boleh di antaranya, difilter) dan payload `openingBalance:post` memuat ekuitas 22.000.000.
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi.** **Step 5: Jalankan** — PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(ui): onboarding 4 langkah"`

**Verify:** `npx vitest run tests/renderer/onboarding.test.ts tests/renderer/onboarding-page.test.tsx`. **Impacts:** —

---

## T3.8 UI Catat Uang Masuk/Keluar + daftar transaksi 🟡

**Butuh:** T3.6 (paralel dengan T3.7)

**Files:**
- Create: `src/renderer/src/lib/quick-entry.ts`, `components/transactions/QuickEntryModal.tsx`, `components/transactions/TransferModal.tsx`, `pages/TransactionsPage.tsx`
- Modify: `src/renderer/src/App.tsx` (halaman `transactions` memakai `TransactionsPage`)
- Test: `tests/renderer/quick-entry.test.ts`, `tests/renderer/quick-entry-modal.test.tsx`

Acuan visual dan teks: modal pada `docs/mockups/dashboard2.html` (jumlah → untuk apa → ke mana/dari mana → catatan; chip nominal cepat 100 rb/500 rb/1 jt/5 jt; kalimat penenang "Pembukuan (jurnal) dibuat otomatis dan selalu seimbang").

**Interfaces — Produces:**

```ts
export interface QuickEntryDraft { amount: number; categoryId: string | null; financialAccountId: string | null }
export function validateQuickEntry(d: QuickEntryDraft): { amount?: string; categoryId?: string; financialAccountId?: string };
// amount <= 0 → 'Isi jumlah uang lebih dari 0.'; categoryId null → 'Pilih untuk apa uang ini.'; financialAccountId null → 'Pilih rekening.'
export function openQuickEntry(mode: 'in' | 'out'): void;      // store zustand agar modal bisa dibuka dari tombol mana pun (dipakai T7.2)
```

Perilaku: `idempotencyKey = crypto.randomUUID()` dibuat saat modal dibuka; simpan → `transaction:create` (`type` `INCOME` bila `in`, `EXPENSE` bila `out`; `date` = hari ini lokal kecuali diubah); sukses → tutup modal, toast "Uang masuk Rp X tersimpan" dengan aksi **Batalkan** yang memanggil `transaction:reverse` (`reason: 'Dibatalkan pengguna'`). `TransactionsPage`: chip filter Semua/Uang Masuk/Uang Keluar/Pindah Uang, kolom cari (tunda 250 ms), rentang tanggal bawaan bulan ini, daftar mirip "Catatan Terakhir" mockup, tombol "Batalkan catatan" per baris → `ConfirmDialog` + alasan wajib → `transaction:reverse`; baris berstatus REVERSED tampil dicoret dengan `StatusBadge` "Dibatalkan".

- [ ] **Step 1: Tes logika** — `tests/renderer/quick-entry.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { validateQuickEntry } from '@renderer/lib/quick-entry';

describe('validateQuickEntry', () => {
  it('semua kosong menghasilkan tiga pesan', () => {
    expect(validateQuickEntry({ amount: 0, categoryId: null, financialAccountId: null })).toEqual({
      amount: 'Isi jumlah uang lebih dari 0.', categoryId: 'Pilih untuk apa uang ini.', financialAccountId: 'Pilih rekening.' });
  });
  it('lengkap tidak menghasilkan pesan', () => {
    expect(validateQuickEntry({ amount: 750_000, categoryId: 'c', financialAccountId: 'f' })).toEqual({});
  });
});
```

- [ ] **Step 2: Tes modal** — `tests/renderer/quick-entry-modal.test.tsx` (jsdom, `vi.useFakeTimers({ toFake: ['Date'] })` + `vi.setSystemTime('2026-11-04T10:00:00')`; mock `invoke` untuk `category:list` dan `financialAccount:list`): (a) klik Simpan dengan jumlah kosong → muncul alert "Isi jumlah uang lebih dari 0." dan `transaction:create` **tidak** dipanggil; (b) isi 750.000, pilih kategori dan rekening → `invoke` dipanggil dengan `('transaction:create', { type: 'INCOME', date: '2026-11-04', amount: 750000, categoryId: <id>, financialAccountId: <id>, description: undefined, idempotencyKey: expect.any(String) })`; (c) setelah sukses toast berisi "tersimpan" muncul.
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi.** **Step 5: Jalankan** — PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(ui): catat uang masuk/keluar dan daftar transaksi"`

**Verify:** `npx vitest run tests/renderer/quick-entry.test.ts tests/renderer/quick-entry-modal.test.tsx`. **Impacts:** `tests/renderer/app-shell.test.tsx` (karena `App.tsx` berubah) — jalankan sekali.

**Gate T3:** INDEX §8 baris T3.
