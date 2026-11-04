import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = 'src/renderer/src';
const LEGACY = /\b(?:text|bg|border|ring|from|to|fill|stroke)-(?:navy|sage|slate-[a-z]+)\b|\bhover:bg-navy-hover\b|\b(?:text|bg)-white\b|#[0-9a-fA-F]{6}\b/;
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : /\.(tsx?|css)$/.test(p) ? [p] : []; });

describe('guard warna', () => {
  it('kode UI tidak memakai kelas warna lama atau hex (kecuali theme/tokens.css)', () => {
    const hits: string[] = [];
    for (const f of files(ROOT)) {
      if (f.replace(/\\/g, '/').endsWith('theme/tokens.css')) continue;
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (LEGACY.test(line)) hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 110)}`); });
    }
    expect(hits).toEqual([]);
  });
});
