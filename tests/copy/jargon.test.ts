import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = 'src/renderer/src';
const EXCLUDE = [`pages${sep}advanced`, `components${sep}advanced`];
const BANNED = ['debit', 'debet', 'kredit', 'posting', 'settlement', 'reversal', 'coa', 'double-entry', 'receivable', 'payable'];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : []; });
}
function visibleStrings(src: string): string[] {
  const noComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const lits = [...noComments.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map((m) => m[2]).filter((s) => /\s/.test(s) || /^[A-Z]/.test(s));
  const jsx = [...noComments.matchAll(/>([^<>{}]+)</g)].map((m) => m[1].trim()).filter(Boolean);
  return [...lits, ...jsx];
}

describe('guard istilah akuntansi di layar utama', () => {
  it('tidak ada istilah teknis di teks yang tampil ke owner', () => {
    const hits: string[] = [];
    for (const f of files(ROOT)) {
      if (EXCLUDE.some((e) => relative(ROOT, f).startsWith(e))) continue;
      for (const s of visibleStrings(readFileSync(f, 'utf8'))) {
        for (const w of BANNED) if (new RegExp(`\\b${w}\\b`, 'i').test(s)) hits.push(`${relative(ROOT, f)}: "${s}" memuat "${w}"`);
      }
    }
    expect(hits).toEqual([]);
  });
});
