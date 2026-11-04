import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/renderer/src/theme/tokens.css', 'utf8');
const block = (sel: string) => css.match(new RegExp(`${sel.replace(/[[\]'"=.]/g, '\\$&')}\\s*\\{([\\s\\S]*?)\\}`))?.[1] ?? '';
const names = (b: string) => [...b.matchAll(/--c-([a-z0-9-]+)\s*:/g)].map((m) => m[1]).sort();

describe('tokens.css', () => {
  it('tema terang dan gelap mendefinisikan token yang persis sama', () => {
    const light = names(block(':root')); const dark = names(block("[data-theme='dark']"));
    expect(light.length).toBeGreaterThan(20);
    expect(dark).toEqual(light);
  });
  it('setiap token yang dipakai tailwind.config.js ada di tokens.css', () => {
    const cfg = readFileSync('tailwind.config.js', 'utf8');
    const used = [...cfg.matchAll(/v\('([a-z0-9-]+)'\)/g)].map((m) => m[1]);
    const defined = new Set(names(block(':root')));
    expect(used.length).toBeGreaterThan(20);
    expect(used.filter((u) => !defined.has(u))).toEqual([]);
  });
});
