// Codemod sekali pakai: kelas warna lama → token semantik (docs/PLANS/V2/INDEX.md §3).
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'src/renderer/src';
const PAIRS = [['bg-navy', 'bg-primary', 'text-on-primary'], ['bg-sage', 'bg-accent', 'text-on-accent']];
const GLOBAL = [
  [/\bhover:bg-navy-hover\b/g, 'hover:bg-primary-hover'], [/\bhover:bg-sage-dark\b/g, 'hover:bg-accent-hover'],
  [/\bbg-navy\/(\d+)\b/g, 'bg-scrim/$1'],
  [/\b((?:hover:|focus:|focus-within:)?border)-navy\b/g, '$1-fg'], [/\btext-navy\b/g, 'text-fg'],
  [/\btext-sage(?:-dark)?\b/g, 'text-accent-fg'], [/\b(bg|border)-sage\/(\d+)\b/g, '$1-accent/$2'],
  [/\btext-slate-secondary\b/g, 'text-fg-muted'], [/\btext-slate-subtle\b/g, 'text-fg-subtle'],
  [/\bborder-slate-border\b/g, 'border-line'], [/\b(bg|border)-slate-divider\b/g, '$1-divider'],
  [/\btext-status-(success|warning|error|info)\b(?!-)/g, 'text-status-$1-fg'],
  [/\btext-\[#B45309\]/g, 'text-status-warning-fg'], [/\btext-\[#B91C1C\]/g, 'text-status-error-fg'],
  [/\btext-\[#15803D\]/g, 'text-status-success-fg'], [/\btext-\[#0369A1\]/g, 'text-status-info-fg']
];
const files = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : []; });
const LIT = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;

for (const f of files(ROOT)) {
  let s = readFileSync(f, 'utf8'); const before = s;
  s = s.replace(LIT, (m, q, body) => {
    let b = body;
    for (const [from, to, onTo] of PAIRS) {
      if (new RegExp(`\\b${from}\\b`).test(b) && /\btext-white\b/.test(b)) b = b.replace(new RegExp(`\\b${from}\\b`, 'g'), to).replace(/\btext-white\b/g, onTo);
    }
    return q + b + q;
  });
  for (const [re, to] of GLOBAL) s = s.replace(re, to);
  if (s !== before) { writeFileSync(f, s); console.log('diubah:', f); }
}
