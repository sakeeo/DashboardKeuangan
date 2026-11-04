import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/renderer/src/theme/tokens.css', 'utf8');
const parse = (sel: string): Record<string, [number, number, number]> => {
  const body = css.match(new RegExp(`${sel.replace(/[[\]'"=.]/g, '\\$&')}\\s*\\{([\\s\\S]*?)\\}`))![1];
  return Object.fromEntries([...body.matchAll(/--c-([a-z0-9-]+)\s*:\s*(\d+)\s+(\d+)\s+(\d+)\s*;/g)].map((m) => [m[1], [+m[2], +m[3], +m[4]] as [number, number, number]]));
};
const lum = ([r, g, b]: number[]) => { const f = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = (fg: number[], a: number, bg: number[]) => fg.map((c, i) => Math.round(a * c + (1 - a) * bg[i]));

const PAIRS: [string, string][] = [['fg', 'background'], ['fg', 'surface'], ['fg-muted', 'background'], ['fg-muted', 'surface'], ['fg-muted', 'surface-2'],
  ['fg-subtle', 'surface'], ['fg-subtle', 'surface-2'], ['on-primary', 'primary'], ['on-accent', 'accent'], ['on-hero', 'hero'], ['accent-fg', 'surface']];

describe.each([['terang', ':root'], ['gelap', "[data-theme='dark']"]])('kontras tema %s', (_n, sel) => {
  const t = parse(sel);
  it.each(PAIRS)('%s di atas %s ≥ 4,5:1', (fg, bg) => { expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5); });
  it.each(['success', 'warning', 'error', 'info'])('status-%s-fg di atas isinya (15%) ≥ 4,5:1', (s) => {
    expect(ratio(t[`${s}-fg`], over(t[s], 0.15, t.surface))).toBeGreaterThanOrEqual(4.5);
  });
});
