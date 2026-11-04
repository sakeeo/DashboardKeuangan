# T4 — Piutang & Utang (Tagihan)

Konteks wajib: INDEX bagian 1–5. Tes di `tests/billing/`. Tabel: `parties`, `invoices`, `invoice_lines`, `bills`, `bill_lines`, `settlements` (DDL ada di `001_initial_schema.sql`). Fixture: `makeBusiness`, `makeCashBank`, `expectCode`.

Istilah UI: piutang = "Tagihan ke pelanggan", utang usaha = "Tagihan dari pemasok" (INDEX §5). Kode akun: Piutang `1301`, Utang `2101`.

---

## T4.1 `PartyService` + helper billing bersama 🟢

**Butuh:** T3.6

**Files:**
- Create: `src/shared/schemas/party.ts`, `src/main/services/party.service.ts`, `src/main/services/billing/shared.ts`
- Test: `tests/billing/party.test.ts`, `tests/billing/shared.test.ts`

**Interfaces — Produces:**

```ts
// schemas/party.ts
export const CreatePartySchema = z.object({ name: z.string().trim().min(1), partyType: z.enum(['CUSTOMER','VENDOR','BOTH']),
  phone: z.string().optional(), email: z.string().email().optional(), address: z.string().optional() });
export interface PartyRow { id: string; name: string; partyType: 'CUSTOMER'|'VENDOR'|'BOTH'; phone: string|null; email: string|null; address: string|null; isActive: boolean }
export class PartyService {
  constructor(db: Database.Database)
  create(ctx: Ctx, input: z.input<typeof CreatePartySchema>): PartyRow
  update(ctx: Ctx, id: string, patch: Partial<z.input<typeof CreatePartySchema>>): PartyRow
  list(ctx: Ctx, opts?: { role?: 'CUSTOMER'|'VENDOR'; q?: string; includeInactive?: boolean }): PartyRow[]   // role CUSTOMER juga memuat BOTH
  deactivate(ctx: Ctx, id: string): void   // HAS_OUTSTANDING_BALANCE bila masih ada faktur/tagihan belum lunas
}
// billing/shared.ts
export type DocStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'VOID';
export function computeStatus(total: number, paid: number, dueDate: IsoDate, today: IsoDate): DocStatus;
export interface DocLineInput { accountId: string; itemName: string; quantity: number; unitPrice: number }
export function priceLines(lines: DocLineInput[]): { lines: (DocLineInput & { subtotal: number })[]; total: number };
export function sumByAccount(lines: { accountId: string; subtotal: number }[]): { accountId: string; amount: number }[];  // urutan kemunculan pertama
```

Aturan `computeStatus`: `paid === total` → `PAID` (walau lewat jatuh tempo); `dueDate < today` → `OVERDUE`; `paid > 0` → `PARTIALLY_PAID`; selain itu `UNPAID`. `priceLines`: `quantity` integer > 0, `unitPrice` integer ≥ 0 (`INVALID_AMOUNT` bila tidak), `subtotal = quantity * unitPrice`, `total` > 0 (selain itu `INVALID_AMOUNT`).

- [ ] **Step 1: Tes `tests/billing/shared.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { computeStatus, priceLines, sumByAccount } from '@main/services/billing/shared';
import { expectCode } from '../helpers/expect-code';

describe('computeStatus', () => {
  const due = '2026-02-01';
  it('UNPAID, PARTIALLY_PAID, PAID, OVERDUE', () => {
    expect(computeStatus(5_000_000, 0, due, '2026-01-15')).toBe('UNPAID');
    expect(computeStatus(5_000_000, 2_000_000, due, '2026-01-15')).toBe('PARTIALLY_PAID');
    expect(computeStatus(5_000_000, 5_000_000, due, '2026-03-01')).toBe('PAID');
    expect(computeStatus(5_000_000, 0, due, '2026-02-02')).toBe('OVERDUE');
    expect(computeStatus(5_000_000, 2_000_000, due, '2026-02-02')).toBe('OVERDUE');
    expect(computeStatus(5_000_000, 0, due, '2026-02-01')).toBe('UNPAID');
  });
});
describe('priceLines', () => {
  it('menghitung subtotal dan total', () => {
    const r = priceLines([{ accountId: 'a', itemName: 'X', quantity: 3, unitPrice: 1_000_000 }, { accountId: 'b', itemName: 'Y', quantity: 1, unitPrice: 2_000_000 }]);
    expect(r.total).toBe(5_000_000);
    expect(r.lines.map((l) => l.subtotal)).toEqual([3_000_000, 2_000_000]);
  });
  it('menolak qty 0, harga pecahan, dan total nol', () => {
    expectCode(() => priceLines([{ accountId: 'a', itemName: 'X', quantity: 0, unitPrice: 5 }]), 'INVALID_AMOUNT');
    expectCode(() => priceLines([{ accountId: 'a', itemName: 'X', quantity: 1, unitPrice: 5.5 }]), 'INVALID_AMOUNT');
    expectCode(() => priceLines([{ accountId: 'a', itemName: 'X', quantity: 1, unitPrice: 0 }]), 'INVALID_AMOUNT');
  });
});
describe('sumByAccount', () => {
  it('menggabungkan akun yang sama', () => {
    expect(sumByAccount([{ accountId: 'a', subtotal: 1 }, { accountId: 'b', subtotal: 2 }, { accountId: 'a', subtotal: 3 }]))
      .toEqual([{ accountId: 'a', amount: 4 }, { accountId: 'b', amount: 2 }]);
  });
});
```

- [ ] **Step 2: Tes `tests/billing/party.test.ts`** — kasus: `create` lalu `list({role:'CUSTOMER'})` memuat CUSTOMER dan BOTH tetapi bukan VENDOR; `q:'sumber'` mencari nama (huruf besar/kecil tak berpengaruh); `update` mengubah telepon; `deactivate` pada pihak yang punya faktur `UNPAID` (INSERT mentah ke `invoices` dengan `total_amount=1000, paid_amount=0, status='UNPAID'`) → `HAS_OUTSTANDING_BALANCE`; tanpa tagihan → tidak muncul di `list` bawaan tetapi muncul dengan `includeInactive`.
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi** (INSERT `parties(id, business_id, name, party_type, phone, email, address)`).
- [ ] **Step 5: Jalankan** — PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(billing): PartyService dan helper status/penjumlahan"`

**Verify:** `npx vitest run tests/billing/party.test.ts tests/billing/shared.test.ts`. **Impacts:** —

---

## T4.2 `InvoiceService` (tagihan ke pelanggan) 🔴

**Butuh:** T4.1

**Files:**
- Create: `src/shared/schemas/invoice.ts`, `src/main/services/invoice.service.ts`
- Test: `tests/billing/invoice.test.ts`

**Interfaces — Produces:**

```ts
export const CreateInvoiceSchema = z.object({ partyId: z.string(), date: IsoDateSchema, dueDate: IsoDateSchema,
  lines: z.array(z.object({ revenueAccountId: z.string(), itemName: z.string().trim().min(1), quantity: z.number().int().positive(), unitPrice: z.number().int().nonnegative() })).min(1),
  notes: z.string().max(300).optional() });
export interface InvoiceRow { id: string; number: string; partyId: string; partyName: string; date: IsoDate; dueDate: IsoDate;
  total: number; paid: number; outstanding: number; status: DocStatus }
export interface InvoiceDetail extends InvoiceRow { notes: string | null; journalId: string | null;
  lines: { itemName: string; quantity: number; unitPrice: number; subtotal: number; accountId: string }[] }
export class InvoiceService {
  constructor(db: Database.Database, engine?: AccountingEngine, reversal?: ReversalService)
  create(ctx: Ctx, input: z.input<typeof CreateInvoiceSchema>, today: IsoDate): { invoiceId: string; invoiceNumber: string; journalId: string; total: number }
  get(ctx: Ctx, id: string): InvoiceDetail
  list(ctx: Ctx, f?: { status?: DocStatus; partyId?: string; from?: IsoDate; to?: IsoDate; q?: string }): InvoiceRow[]
  void(ctx: Ctx, id: string, reason: string, today: IsoDate): void
}
```

Aturan: pihak harus aktif dan `CUSTOMER`/`BOTH` (`VALIDATION_ERROR`); `dueDate >= date` (`VALIDATION_ERROR`); akun tiap baris bertipe REVENUE (`VALIDATION_ERROR`). Jurnal (`source_module='INVOICE'`): **Debit 1301 = total**; **Kredit** per akun pendapatan = jumlah subtotal akun itu (`sumByAccount`). Nomor `INV-YYYYMM-NNNN`. Status awal `computeStatus(total, 0, dueDate, today)`. `void`: hanya bila `paid_amount = 0` dan status bukan `VOID` (selain itu `INVALID_DOCUMENT_STATE`); balik jurnal lewat `ReversalService` (tanggal pembalikan = `today`), set `status='VOID'`.

- [ ] **Step 1: Tes `tests/billing/invoice.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { InvoiceService } from '@main/services/invoice.service';
import { PartyService } from '@main/services/party.service';
import { getMovements } from '@main/services/accounting/balances';
import { createTestDb, makeBusiness } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const svc = new InvoiceService(db);
  const parties = new PartyService(db);
  const pelanggan = parties.create(ctx, { name: 'CV Sejahtera Abadi', partyType: 'CUSTOMER' });
  const pemasok = parties.create(ctx, { name: 'PT Sumber Makmur', partyType: 'VENDOR' });
  const input = (over: Record<string, unknown> = {}) => ({ partyId: pelanggan.id, date: '2026-01-10', dueDate: '2026-02-10',
    lines: [{ revenueAccountId: acc['4101'], itemName: 'Barang', quantity: 3, unitPrice: 1_000_000 }, { revenueAccountId: acc['4201'], itemName: 'Jasa', quantity: 1, unitPrice: 2_000_000 }], ...over });
  return { db, ctx, acc, svc, pelanggan, pemasok, input };
}

describe('InvoiceService', () => {
  it('3.1 membuat faktur Rp5.000.000: status UNPAID, jurnal Dr Piutang / Cr dua akun pendapatan', () => {
    const { db, ctx, svc, input } = setup();
    const r = svc.create(ctx, input(), '2026-01-10');
    expect(r).toMatchObject({ invoiceNumber: 'INV-202601-0001', total: 5_000_000 });
    const d = svc.get(ctx, r.invoiceId);
    expect(d).toMatchObject({ status: 'UNPAID', paid: 0, outstanding: 5_000_000 });
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(r.journalId);
    expect(lines).toEqual([{ code: '1301', debit: 5_000_000, credit: 0 }, { code: '4101', debit: 0, credit: 3_000_000 }, { code: '4201', debit: 0, credit: 2_000_000 }]);
  });
  it('menolak pihak yang hanya pemasok, jatuh tempo sebelum tanggal, dan akun non-pendapatan', () => {
    const { ctx, acc, svc, pemasok, input } = setup();
    expectCode(() => svc.create(ctx, input({ partyId: pemasok.id }), '2026-01-10'), 'VALIDATION_ERROR');
    expectCode(() => svc.create(ctx, input({ dueDate: '2026-01-01' }), '2026-01-10'), 'VALIDATION_ERROR');
    expectCode(() => svc.create(ctx, input({ lines: [{ revenueAccountId: acc['6301'], itemName: 'X', quantity: 1, unitPrice: 10 }] }), '2026-01-10'), 'VALIDATION_ERROR');
  });
  it('status awal OVERDUE bila jatuh tempo sudah lewat saat dibuat', () => {
    const { ctx, svc, input } = setup();
    const r = svc.create(ctx, input({ date: '2026-01-01', dueDate: '2026-01-05' }), '2026-01-20');
    expect(svc.get(ctx, r.invoiceId).status).toBe('OVERDUE');
  });
  it('void tanpa pembayaran membalik jurnal dan status VOID; dengan pembayaran ditolak', () => {
    const { db, ctx, svc, input } = setup();
    const a = svc.create(ctx, input(), '2026-01-10');
    svc.void(ctx, a.invoiceId, 'Salah pelanggan', '2026-01-11');
    expect(svc.get(ctx, a.invoiceId).status).toBe('VOID');
    const piutang = getMovements(db, ctx.businessId, null, '2026-12-31').find((m) => m.code === '1301')!;
    expect(piutang.debit - piutang.credit).toBe(0);
    const b = svc.create(ctx, input(), '2026-01-10');
    db.prepare('UPDATE invoices SET paid_amount = 1000 WHERE id = ?').run(b.invoiceId);
    expectCode(() => svc.void(ctx, b.invoiceId, 'x', '2026-01-11'), 'INVALID_DOCUMENT_STATE');
  });
  it('list memfilter status dan pencarian nama pelanggan', () => {
    const { ctx, svc, input } = setup();
    svc.create(ctx, input(), '2026-01-10');
    expect(svc.list(ctx, { status: 'UNPAID' })).toHaveLength(1);
    expect(svc.list(ctx, { status: 'PAID' })).toHaveLength(0);
    expect(svc.list(ctx, { q: 'sejahtera' })).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Jalankan, gagal.**
- [ ] **Step 3: Implementasi** dalam `db.transaction`: validasi → `priceLines` → INSERT `invoices` (`journal_entry_id` NULL) → `engine.post({... sourceModule:'INVOICE'})` → UPDATE `invoices.journal_entry_id` → INSERT `invoice_lines` → `writeAudit('CREATE','INVOICE')`. Kolom: `invoice_lines(id, invoice_id, revenue_account_id, item_name, quantity, unit_price, subtotal)`. Akun Piutang lewat `new AccountService(db).getByCode(ctx, '1301')`.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(billing): InvoiceService"`

**Verify:** `npx vitest run tests/billing/invoice.test.ts`. **Impacts:** —

---

## T4.3 `BillService` (tagihan dari pemasok) 🔴

**Butuh:** T4.1 (paralel dengan T4.2)

**Files:**
- Create: `src/shared/schemas/bill.ts`, `src/main/services/bill.service.ts`
- Test: `tests/billing/bill.test.ts`

**Interfaces — Produces:** identik dengan `InvoiceService` dengan nama `Bill*`: `CreateBillSchema` (field baris `accountId` — akun beban **atau** aset), `BillRow`/`BillDetail` (`number`, `partyId`, `partyName`, `date`, `dueDate`, `total`, `paid`, `outstanding`, `status`), `BillService.create/get/list/void` (signature sama, `create` mengembalikan `{ billId, billNumber, journalId, total }`).

Aturan: pihak `VENDOR`/`BOTH`; akun baris bertipe EXPENSE atau ASSET (`VALIDATION_ERROR` selain itu). Jurnal (`source_module='BILL'`): **Debit** per akun baris (`sumByAccount`), **Kredit 2101 = total**. Nomor `BIL-YYYYMM-NNNN`. Kolom baris: `bill_lines(id, bill_id, expense_or_asset_account_id, item_name, quantity, unit_price, subtotal)`. `void` sama dengan faktur.

- [ ] **Step 1: Tes `tests/billing/bill.test.ts`** — fixture sama dengan faktur (pemasok `PT Sumber Makmur`). Kasus: (a) tagihan Rp5.200.000 dengan baris `5101` Rp4.000.000 dan `6201` Rp1.200.000 → nomor `BIL-202601-0001`, jurnal `[{code:'5101',debit:4_000_000}, {code:'6201',debit:1_200_000}, {code:'2101',credit:5_200_000}]`, status `UNPAID`; (b) baris ke akun aset `1501` diterima (pembelian peralatan kredit); (c) pelanggan-saja ditolak, akun pendapatan `4101` ditolak (`VALIDATION_ERROR`); (d) `void` tanpa bayar → `VOID` dan saldo `2101` net nol; (e) `list({status:'UNPAID'})`.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** (cermin T4.2). **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(billing): BillService"`

**Verify:** `npx vitest run tests/billing/bill.test.ts`. **Impacts:** —

---

## T4.4 `SettlementService` (bayar / tandai lunas) 🔴

**Butuh:** T4.2, T4.3

**Files:**
- Create: `src/shared/schemas/settlement.ts`, `src/main/services/settlement.service.ts`
- Test: `tests/billing/settlement.test.ts`

**Interfaces — Produces:**

```ts
export const PaySchema = z.object({ documentType: z.enum(['INVOICE','BILL']), documentId: z.string(), date: IsoDateSchema,
  financialAccountId: z.string(), amount: RupiahPositiveSchema, referenceNumber: z.string().max(60).optional() });
export interface SettlementRow { id: string; date: IsoDate; amount: number; financialAccountName: string; referenceNumber: string | null; reversed: boolean }
export class SettlementService {
  constructor(db: Database.Database, engine?: AccountingEngine, reversal?: ReversalService)
  pay(ctx: Ctx, input: z.input<typeof PaySchema>, today: IsoDate): { settlementId: string; journalId: string; newStatus: DocStatus; remaining: number }
  list(ctx: Ctx, documentType: 'INVOICE'|'BILL', documentId: string): SettlementRow[]
  reverse(ctx: Ctx, settlementId: string, reason: string, today: IsoDate): void
}
```

Aturan `pay`: dokumen harus ada, tidak `VOID` (`INVALID_DOCUMENT_STATE`); `amount > sisa` (termasuk dokumen sudah `PAID`) → `OVERPAYMENT_NOT_ALLOWED` dan **tidak ada** yang tersimpan; `date >= tanggal dokumen` (`VALIDATION_ERROR`). Jurnal (`source_module='SETTLEMENT'`, tanggal = `date`): INVOICE → **Debit** akun COA rekening, **Kredit 1301**; BILL → **Debit 2101**, **Kredit** akun COA rekening. Lalu `paid_amount += amount` dan `status = computeStatus(total, paid, dueDate, today)`; INSERT `settlements`. `reverse`: balik jurnal pelunasan (`ReversalService`, tanggal = `today`), kurangi `paid_amount`, hitung ulang status; pembalikan ganda → `ALREADY_REVERSED`. `list` menandai `reversed` dari status jurnal `REVERSED`.

- [ ] **Step 1: Tes `tests/billing/settlement.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { InvoiceService } from '@main/services/invoice.service';
import { BillService } from '@main/services/bill.service';
import { PartyService } from '@main/services/party.service';
import { SettlementService } from '@main/services/settlement.service';
import { LedgerService } from '@main/services/accounting/ledger.service';
import { createTestDb, makeBusiness } from '../helpers/db';
import { makeCashBank } from '../helpers/fixtures';
import { expectCode } from '../helpers/expect-code';

function setup() {
  const db = createTestDb(); const { ctx, acc } = makeBusiness(db); const fa = makeCashBank(db, ctx);
  const parties = new PartyService(db); const invoices = new InvoiceService(db); const bills = new BillService(db); const svc = new SettlementService(db);
  const pel = parties.create(ctx, { name: 'Pelanggan', partyType: 'CUSTOMER' }); const pem = parties.create(ctx, { name: 'Pemasok', partyType: 'VENDOR' });
  const inv = () => invoices.create(ctx, { partyId: pel.id, date: '2026-01-10', dueDate: '2026-02-10',
    lines: [{ revenueAccountId: acc['4101'], itemName: 'Barang', quantity: 1, unitPrice: 5_000_000 }] }, '2026-01-10');
  const bill = () => bills.create(ctx, { partyId: pem.id, date: '2026-01-10', dueDate: '2026-02-10',
    lines: [{ accountId: acc['5101'], itemName: 'Stok', quantity: 1, unitPrice: 5_000_000 }] }, '2026-01-10');
  const pay = (type: 'INVOICE' | 'BILL', id: string, amount: number, date = '2026-01-20') =>
    svc.pay(ctx, { documentType: type, documentId: id, date, financialAccountId: fa.bank, amount }, '2026-01-20');
  return { db, ctx, acc, fa, invoices, bills, svc, inv, bill, pay };
}

describe('SettlementService', () => {
  it('3.2/3.3 cicilan 2jt lalu 3jt: PARTIALLY_PAID → PAID, sisa 3jt → 0', () => {
    const { ctx, invoices, inv, pay } = setup(); const { invoiceId } = inv();
    expect(pay('INVOICE', invoiceId, 2_000_000)).toMatchObject({ newStatus: 'PARTIALLY_PAID', remaining: 3_000_000 });
    expect(pay('INVOICE', invoiceId, 3_000_000)).toMatchObject({ newStatus: 'PAID', remaining: 0 });
    expect(invoices.get(ctx, invoiceId)).toMatchObject({ status: 'PAID', paid: 5_000_000, outstanding: 0 });
  });
  it('3.4 pembayaran berlebih Rp6.000.000 ditolak tanpa jurnal baru', () => {
    const { db, inv, pay } = setup(); const { invoiceId } = inv();
    const before = db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get();
    expectCode(() => pay('INVOICE', invoiceId, 6_000_000), 'OVERPAYMENT_NOT_ALLOWED');
    expect(db.prepare('SELECT COUNT(*) FROM journal_entries').pluck().get()).toBe(before);
    expect(db.prepare('SELECT COUNT(*) FROM settlements').pluck().get()).toBe(0);
  });
  it('jurnal pelunasan faktur: Dr Bank, Cr Piutang; saldo piutang turun', () => {
    const { db, ctx, svc, inv, pay } = setup(); const { invoiceId } = inv();
    const r = pay('INVOICE', invoiceId, 2_000_000);
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(r.journalId);
    expect(lines).toEqual([{ code: '1201', debit: 2_000_000, credit: 0 }, { code: '1301', debit: 0, credit: 2_000_000 }]);
    const tb = new LedgerService(db).getTrialBalance(ctx, '2026-12-31');
    expect(tb.rows.find((x) => x.code === '1301')!.debitBalance).toBe(3_000_000);
    expect(svc.list(ctx, 'INVOICE', invoiceId)).toHaveLength(1);
  });
  it('jurnal pembayaran tagihan: Dr Utang Usaha, Cr Bank', () => {
    const { db, bill, pay } = setup(); const { billId } = bill();
    const r = pay('BILL', billId, 5_000_000);
    expect(r.newStatus).toBe('PAID');
    const lines = db.prepare('SELECT a.code, jl.debit, jl.credit FROM journal_lines jl JOIN accounts a ON a.id = jl.account_id WHERE jl.journal_entry_id = ? ORDER BY jl.rowid').all(r.journalId);
    expect(lines).toEqual([{ code: '2101', debit: 5_000_000, credit: 0 }, { code: '1201', debit: 0, credit: 5_000_000 }]);
  });
  it('reverse pelunasan mengembalikan sisa tagihan dan status; ganda ditolak', () => {
    const { ctx, invoices, svc, inv, pay } = setup(); const { invoiceId } = inv();
    const r = pay('INVOICE', invoiceId, 2_000_000);
    svc.reverse(ctx, r.settlementId, 'Salah rekening', '2026-01-21');
    expect(invoices.get(ctx, invoiceId)).toMatchObject({ paid: 0, outstanding: 5_000_000, status: 'UNPAID' });
    expect(svc.list(ctx, 'INVOICE', invoiceId)[0].reversed).toBe(true);
    expectCode(() => svc.reverse(ctx, r.settlementId, 'lagi', '2026-01-22'), 'ALREADY_REVERSED');
  });
  it('menolak pelunasan faktur VOID dan tanggal sebelum tanggal faktur', () => {
    const { ctx, invoices, inv, pay } = setup(); const a = inv();
    expectCode(() => pay('INVOICE', a.invoiceId, 100, '2026-01-05'), 'VALIDATION_ERROR');
    invoices.void(ctx, a.invoiceId, 'batal', '2026-01-11');
    expectCode(() => pay('INVOICE', a.invoiceId, 100), 'INVALID_DOCUMENT_STATE');
  });
});
```

- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi** — satu `db.transaction`; muat dokumen dari `invoices` atau `bills` sesuai `documentType`; `settlements(id, business_id, document_type, document_id, payment_date, financial_account_id, amount, reference_number, journal_entry_id)`. Pembalikan: `reverse` mencari `journal_entry_id` pelunasan, memanggil `ReversalService`, lalu `UPDATE` dokumen.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(billing): SettlementService pelunasan bertahap"`

**Verify:** `npx vitest run tests/billing/settlement.test.ts`. **Impacts:** `tests/billing/invoice.test.ts` hanya bila `InvoiceService` ikut berubah.

---

## T4.5 Overdue + aging + daftar perhatian 🟡

**Butuh:** T4.4

**Files:**
- Create: `src/main/services/billing/aging.service.ts`
- Modify: `src/main/utils/date.ts` (tambah `daysBetween`)
- Test: `tests/billing/aging.test.ts`

**Interfaces — Produces:**

```ts
// date.ts
export function daysBetween(from: IsoDate, to: IsoDate): number;     // to - from dalam hari (bisa negatif)
// aging.service.ts
export type AgingBucket = 'BELUM_JATUH_TEMPO' | '0-30' | '31-60' | '61-90' | '>90';
export interface AgingRow { docId: string; number: string; partyName: string; dueDate: IsoDate; outstanding: number; daysOverdue: number; bucket: AgingBucket }
export interface AgingReport { asOf: IsoDate; buckets: Record<AgingBucket, { count: number; amount: number }>; rows: AgingRow[]; total: number }
export interface AttentionItem { kind: 'INVOICE_OVERDUE' | 'BILL_OVERDUE' | 'BILL_DUE_SOON'; docId: string; number: string; partyName: string;
  dueDate: IsoDate; outstanding: number; daysOverdue: number; daysUntilDue: number }
export class AgingService {
  constructor(db: Database.Database)
  refreshOverdue(ctx: Ctx, today: IsoDate): number                    // memperbarui status faktur+tagihan; mengembalikan jumlah baris berubah
  getAging(ctx: Ctx, type: 'INVOICE' | 'BILL', asOf: IsoDate): AgingReport
  listAttention(ctx: Ctx, today: IsoDate, dueSoonDays?: number): AttentionItem[]   // bawaan 7 hari
}
```

Aturan (INDEX D-13): hanya dokumen non-`VOID` dengan `outstanding = total − paid > 0`. `daysOverdue = max(0, daysBetween(dueDate, asOf))`; `dueDate >= asOf` → bucket `BELUM_JATUH_TEMPO`; 1–30 → `0-30`; 31–60; 61–90; >90. `listAttention`: faktur lewat jatuh tempo (`INVOICE_OVERDUE`), tagihan lewat jatuh tempo (`BILL_OVERDUE`), tagihan jatuh tempo dalam `dueSoonDays` hari termasuk hari ini (`BILL_DUE_SOON`); urut: yang terlambat dahulu (`daysOverdue` menurun), lalu yang segera jatuh tempo (`dueDate` menaik). SQL `refreshOverdue`:

```sql
UPDATE invoices SET status = CASE WHEN due_date < @today THEN 'OVERDUE' WHEN paid_amount > 0 THEN 'PARTIALLY_PAID' ELSE 'UNPAID' END
WHERE business_id = @b AND status IN ('UNPAID','PARTIALLY_PAID','OVERDUE') AND paid_amount < total_amount
  AND status <> CASE WHEN due_date < @today THEN 'OVERDUE' WHEN paid_amount > 0 THEN 'PARTIALLY_PAID' ELSE 'UNPAID' END
```
(ulangi untuk `bills`; klausa terakhir membuat `changes` hanya menghitung baris yang benar-benar berubah status.)

- [ ] **Step 1: Tes `tests/billing/aging.test.ts`** — fixture `today = '2026-03-15'`, lima faktur Rp1.000.000 (kecuali E): A jatuh tempo `2026-03-20` (belum), B `2026-03-10` (5 hari → `0-30`), C `2026-02-01` (42 hari → `31-60`), D `2025-11-01` (134 hari → `>90`), E total Rp2.000.000 dibayar Rp500.000 jatuh tempo `2026-03-01` (14 hari, sisa 1.500.000). Karena `InvoiceService.create` memberi status sesuai `today` pembuatan, buat semua dengan `today='2026-01-01'` (D diberi `date='2025-10-01'`, `dueDate='2025-11-01'` sehingga sudah `OVERDUE` sejak dibuat) lalu panggil `refreshOverdue(ctx,'2026-03-15')`. Assert: `refreshOverdue` mengembalikan 3 (B, C, E berubah menjadi `OVERDUE`; A dan D tidak berubah); status B/C/D/E `OVERDUE`, A tetap `UNPAID`; `getAging('INVOICE','2026-03-15')`: `BELUM_JATUH_TEMPO {count:1, amount:1_000_000}`, `0-30 {count:2, amount:2_500_000}` (B + E), `31-60 {count:1, amount:1_000_000}`, `61-90 {count:0, amount:0}`, `>90 {count:1, amount:1_000_000}`, `total 5_500_000`; faktur `VOID` dan `PAID` tidak ikut; `listAttention` memuat B, C, D, E bertipe `INVOICE_OVERDUE` terurut D, C, E, B; tagihan jatuh tempo `2026-03-18` muncul `BILL_DUE_SOON` dengan `daysUntilDue = 3` setelah semua item terlambat; tagihan jatuh tempo `2026-03-30` (15 hari) tidak muncul.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** `daysBetween`: `Math.round((Date.UTC(...to) - Date.UTC(...from)) / 86_400_000)`.
- [ ] **Step 4: Jalankan** — PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(billing): overdue, aging, daftar perhatian"`

**Verify:** `npx vitest run tests/billing/aging.test.ts`. **Impacts:** —

---

## T4.6 IPC domain T4 🟡

**Butuh:** T4.5

**Files:**
- Create: `src/shared/ipc/billing.ts`, `src/main/ipc/billing.ipc.ts`
- Modify: `src/shared/ipc/index.ts` (`...billingApi`), `src/main/services/container.ts` (tambah `parties`, `invoices`, `bills`, `settlements`, `aging`), `src/main/index.ts` (`registerBilling`)
- Test: `tests/billing/ipc.test.ts`

Kanal: `party:list|create|update|deactivate`, `invoice:create|get|list|void`, `bill:create|get|list|void`, `settlement:pay|list|reverse`, `aging:get` (`{type, asOf?}`), `attention:list`. Handler `invoice:list`, `bill:list`, `aging:get`, `attention:list` memanggil `aging.refreshOverdue(ctx, todayLocal())` lebih dulu. `today` untuk operasi tulis = `todayLocal()`.

- [ ] **Step 1: Tes** — `tests/billing/ipc.test.ts` memakai `fakeRegistrar` + `createServices`. Alur: `business:setup` → `party:create` (CUSTOMER) → `invoice:create` (2 baris, total Rp3.000.000) → `settlement:pay` Rp1.000.000 dari rekening kas → `invoice:get` menampilkan `status 'PARTIALLY_PAID'` dan `outstanding 2_000_000` → `aging:get {type:'INVOICE'}` memuat bucket total Rp2.000.000 → payload `settlement:pay` dengan `amount: 0` → `VALIDATION_ERROR`.
- [ ] **Step 2–4:** gagal → implementasi → PASS. **Step 5: Commit** — `git add -A && git commit -m "feat(billing): kanal ipc tagihan"`

**Verify:** `npx vitest run tests/billing/ipc.test.ts`. **Impacts:** `tests/cash/ipc.test.ts` (karena `container.ts` dan `index.ts` berubah) — jalankan sekali.

---

## T4.7 UI Tagihan (piutang & utang) 🟡

**Butuh:** T4.6

**Files:**
- Create: `src/renderer/src/lib/billing.ts`, `pages/BillsPage.tsx`, `components/billing/PayModal.tsx`, `components/billing/NewDocumentModal.tsx`, `components/billing/AgingCards.tsx`
- Modify: `src/renderer/src/App.tsx` (halaman `bills`)
- Test: `tests/renderer/billing.test.ts`, `tests/renderer/pay-modal.test.tsx`

**Interfaces — Produces:**

```ts
export function statusLabel(s: 'UNPAID'|'PARTIALLY_PAID'|'PAID'|'OVERDUE'|'VOID'): string;  // 'Belum dibayar','Dibayar sebagian','Lunas','Terlambat','Dibatalkan'
export function describeDue(dueDate: string, today: string): string;                        // 'Terlambat 5 hari' | 'Jatuh tempo hari ini' | 'Jatuh tempo 3 hari lagi'
export function validatePayment(amount: number, outstanding: number): string | null;        // amount<=0 → 'Isi jumlah uang lebih dari 0.'; > outstanding → 'Jumlah melebihi sisa tagihan.'
```

Halaman `BillsPage`: dua tab "Tagihan ke pelanggan" dan "Tagihan dari pemasok"; kartu ringkasan aging (5 bucket) di atas daftar; tiap baris menampilkan nama pihak, `describeDue`, sisa tagihan, `StatusBadge`, dan tombol **Tandai Lunas** (pelanggan) atau **Bayar Sekarang** (pemasok) yang membuka `PayModal` (jumlah bawaan = sisa, pilihan rekening lewat `ChipGroup`, tanggal hari ini). Tombol "Tambah tagihan" membuka `NewDocumentModal` (pilih/tambah pihak, baris item: nama, jumlah, harga, kategori pendapatan/beban lewat chip). Acuan visual: kartu "Perlu Diurus" pada `docs/mockups/dashboard2.html`.

- [ ] **Step 1: Tes logika `tests/renderer/billing.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { describeDue, statusLabel, validatePayment } from '@renderer/lib/billing';

describe('billing lib', () => {
  it('describeDue', () => {
    expect(describeDue('2026-03-10', '2026-03-15')).toBe('Terlambat 5 hari');
    expect(describeDue('2026-03-15', '2026-03-15')).toBe('Jatuh tempo hari ini');
    expect(describeDue('2026-03-18', '2026-03-15')).toBe('Jatuh tempo 3 hari lagi');
  });
  it('statusLabel', () => { expect(statusLabel('PARTIALLY_PAID')).toBe('Dibayar sebagian'); expect(statusLabel('VOID')).toBe('Dibatalkan'); });
  it('validatePayment', () => {
    expect(validatePayment(0, 100)).toBe('Isi jumlah uang lebih dari 0.');
    expect(validatePayment(101, 100)).toBe('Jumlah melebihi sisa tagihan.');
    expect(validatePayment(100, 100)).toBeNull();
  });
});
```

- [ ] **Step 2: Tes modal `tests/renderer/pay-modal.test.tsx`** (jsdom; `invoke` dimock): `PayModal` dengan `outstanding=3_000_000` menampilkan nilai bawaan "3.000.000"; mengubah ke 4.000.000 lalu Simpan → alert "Jumlah melebihi sisa tagihan." dan `settlement:pay` tidak dipanggil; 2.000.000 → `invoke('settlement:pay', { documentType:'INVOICE', documentId:'inv1', date:<hari ini>, financialAccountId:<id>, amount:2000000, referenceNumber: undefined })`.
- [ ] **Step 3: Jalankan, gagal.** **Step 4: Implementasi.** **Step 5: Jalankan** — PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(ui): halaman tagihan piutang dan utang"`

**Verify:** `npx vitest run tests/renderer/billing.test.ts tests/renderer/pay-modal.test.tsx`. **Impacts:** `tests/renderer/app-shell.test.tsx` (karena `App.tsx` berubah) — jalankan sekali.

**Gate T4:** INDEX §8 baris T4.
