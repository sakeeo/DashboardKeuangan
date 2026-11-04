import { openDatabase } from '@main/database/connection';
import { AccountingEngine } from '@main/services/accounting/engine.service';

const [file, businessId] = process.argv.slice(2);
const db = openDatabase(file);
const id = (code: string) => db.prepare('SELECT id FROM accounts WHERE business_id = ? AND code = ?').pluck().get(businessId, code) as string;
const kas = id('1102'); const jual = id('4101');
const engine = new AccountingEngine(db);
const post = (i: number) => engine.post({ businessId, date: '2026-01-10', description: `crash ${i}`, sourceModule: 'MANUAL' },
  [{ accountId: kas, debit: 1000 + i, credit: 0 }, { accountId: jual, debit: 0, credit: 1000 + i }]);

for (let i = 0; i < 10; i++) post(i);              // 10 jurnal ter-commit
db.exec('BEGIN IMMEDIATE');                        // transaksi besar yang tidak pernah di-commit
for (let i = 10; i < 510; i++) post(i);
process.kill(process.pid, 'SIGKILL');              // mati mendadak sebelum COMMIT
