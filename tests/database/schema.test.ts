import { describe, expect, it } from 'vitest';
import { createTestDb } from '../helpers/db';

const INDEXES = [
  'idx_journal_lines_account_entry', 'idx_journal_entries_date_status', 'idx_journal_entries_business_date',
  'idx_transactions_date', 'idx_transactions_business_type', 'idx_invoices_due_status',
  'idx_bills_due_status', 'idx_settlements_doc', 'idx_accounting_periods_lookup'
];

function seed(db: ReturnType<typeof createTestDb>) {
  db.prepare("INSERT INTO businesses (id, name, business_type) VALUES ('b1','Toko','RETAIL')").run();
  const acc = db.prepare(`INSERT INTO accounts (id, business_id, code, name, account_type, normal_balance)
    VALUES (?, 'b1', ?, ?, ?, ?)`);
  acc.run('a1', '1101', 'Kas', 'ASSET', 'DEBIT');
  acc.run('a2', '4101', 'Jual', 'REVENUE', 'CREDIT');
  db.prepare(`INSERT INTO journal_entries (id, business_id, journal_number, journal_date, description, source_module)
    VALUES ('j1','b1','JRN-202601-0001','2026-01-05','uji','MANUAL')`).run();
  const line = db.prepare('INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES (?, ?, ?, ?, ?)');
  line.run('l1', 'j1', 'a1', 1000, 0);
  line.run('l2', 'j1', 'a2', 0, 1000);
}

describe('skema', () => {
  it('membuat 26 tabel dan 9 indeks kinerja', () => {
    const db = createTestDb();
    const tables = db.prepare("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").pluck().get();
    expect(tables).toBe(26);
    const idx = db.prepare("SELECT name FROM sqlite_master WHERE type='index'").pluck().all() as string[];
    for (const name of INDEXES) expect(idx).toContain(name);
  });

  it('menegakkan foreign key dan CHECK baris jurnal', () => {
    const db = createTestDb(); seed(db);
    expect(() => db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('x','j1','tidak-ada',1,0)").run()).toThrow(/FOREIGN KEY/);
    expect(() => db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('y','j1','a1',5,5)").run()).toThrow(/CHECK/);
    expect(() => db.prepare("INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit) VALUES ('z','j1','a1',0,0)").run()).toThrow(/CHECK/);
  });

  it('menolak UPDATE/DELETE jurnal kecuali POSTED->REVERSED', () => {
    const db = createTestDb(); seed(db);
    expect(() => db.prepare("UPDATE journal_lines SET debit = 9 WHERE id='l1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
    expect(() => db.prepare("DELETE FROM journal_lines WHERE id='l1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
    expect(() => db.prepare("DELETE FROM journal_entries WHERE id='j1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
    expect(() => db.prepare("UPDATE journal_entries SET description='ubah' WHERE id='j1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
    db.prepare("UPDATE journal_entries SET status='REVERSED' WHERE id='j1'").run();
    expect(db.prepare("SELECT status FROM journal_entries WHERE id='j1'").pluck().get()).toBe('REVERSED');
    expect(() => db.prepare("UPDATE journal_entries SET status='POSTED' WHERE id='j1'").run()).toThrow(/IMMUTABLE_JOURNAL/);
  });
});
