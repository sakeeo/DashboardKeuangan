import { readFileSync, writeFileSync } from 'node:fs';

const FENCE = '`'.repeat(3);
const text = readFileSync('docs/DATABASES.md', 'utf8');
const from = text.indexOf('## 3. Skema Lengkap');
const to = text.indexOf('## 5. Data Awal');
if (from < 0 || to < 0) throw new Error('Penanda bagian DATABASES.md tidak ditemukan');
const re = new RegExp(FENCE + 'sql\\r?\\n([\\s\\S]*?)' + FENCE, 'g');
const blocks = [...text.slice(from, to).matchAll(re)].map((m) => m[1]);
writeFileSync('src/main/database/migrations/001_initial_schema.sql', blocks.join('\n'));
console.log(`blok SQL: ${blocks.length}`);
