import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const target = process.argv[2];
if (!['node', 'electron'].includes(target)) {
  console.error('pemakaian: node scripts/ensure-abi.mjs <node|electron>');
  process.exit(2);
}
const marker = 'node_modules/.abi-target';
const current = existsSync(marker) ? readFileSync(marker, 'utf8').trim() : '';
if (current === target) process.exit(0);
const cmd = target === 'node' ? 'npm rebuild better-sqlite3' : 'npx @electron/rebuild -f -w better-sqlite3';
execSync(cmd, { stdio: 'inherit' });
writeFileSync(marker, target);
