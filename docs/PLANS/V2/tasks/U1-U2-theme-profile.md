# U1–U2 — Tema Terang/Gelap dan Profil Usaha

Konteks wajib: V2 INDEX bagian 1–4. Tes tema di `tests/theme/`, profil di `tests/business/` dan `tests/settings/`.

---

## U1.1 Token tema, pemetaan Tailwind, codemod, guard warna 🔴

**Butuh:** —

**Files:**
- Create: `src/renderer/src/theme/tokens.css`, `scripts/codemod-theme.mjs`
- Modify: `tailwind.config.js`, `src/renderer/src/styles.css`
- Modify (lewat codemod + tinjau manual): seluruh `.tsx` di `src/renderer/src` yang memuat kelas/hex lama (±27 berkas; daftar lewat `grep`)
- Test: `tests/theme/tokens.test.ts`, `tests/theme/no-legacy-colors.test.ts`

**Interfaces — Produces:** kelas Tailwind semantik `bg-background bg-surface bg-surface-2 text-fg text-fg-muted text-fg-subtle border-line border-divider bg-primary text-on-primary bg-accent text-on-accent text-accent-fg bg-hero text-on-hero bg-scrim text-status-{success,warning,error,info}-fg bg-status-*` (nilai di V2 INDEX §3).

- [ ] **Step 1: Tes yang gagal** — `tests/theme/tokens.test.ts`

```ts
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
    const used = [...cfg.matchAll(/--c-([a-z0-9-]+)/g)].map((m) => m[1]);
    const defined = new Set(names(block(':root')));
    expect(used.filter((u) => !defined.has(u))).toEqual([]);
  });
});
```

`tests/theme/no-legacy-colors.test.ts` — menolak warna lama dan hex di kode UI:

```ts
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
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (LEGACY.test(line)) hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 100)}`); });
    }
    expect(hits).toEqual([]);
  });
});
```

- [ ] **Step 2: Jalankan, gagal** — `npx vitest run tests/theme` (tokens.css belum ada; legacy banyak).
- [ ] **Step 3: `tokens.css`** — nilai persis dari V2 INDEX §3 (kanal RGB dipisah spasi):

```css
:root {
  color-scheme: light;
  --c-background: 248 250 252; --c-surface: 255 255 255; --c-surface-2: 241 245 249;
  --c-line: 226 232 240; --c-divider: 241 245 249;
  --c-fg: 15 23 42; --c-fg-muted: 82 98 119; --c-fg-subtle: 71 85 105;
  --c-primary: 15 23 42; --c-primary-hover: 2 6 23; --c-on-primary: 255 255 255;
  --c-hero: 15 23 42; --c-on-hero: 255 255 255;
  --c-accent: 4 120 87; --c-accent-hover: 6 95 70; --c-on-accent: 255 255 255; --c-accent-fg: 4 120 87;
  --c-success: 34 197 94; --c-warning: 234 179 8; --c-error: 239 68 68; --c-info: 14 165 233;
  --c-success-fg: 22 101 52; --c-warning-fg: 146 64 14; --c-error-fg: 185 28 28; --c-info-fg: 3 105 161;
  --c-scrim: 2 6 23;
}
[data-theme='dark'] {
  color-scheme: dark;
  --c-background: 11 17 32; --c-surface: 17 24 39; --c-surface-2: 30 41 59;
  --c-line: 51 65 85; --c-divider: 30 41 59;
  --c-fg: 241 245 249; --c-fg-muted: 148 163 184; --c-fg-subtle: 203 213 225;
  --c-primary: 241 245 249; --c-primary-hover: 226 232 240; --c-on-primary: 15 23 42;
  --c-hero: 30 41 59; --c-on-hero: 241 245 249;
  --c-accent: 16 185 129; --c-accent-hover: 52 211 153; --c-on-accent: 5 46 36; --c-accent-fg: 52 211 153;
  --c-success: 34 197 94; --c-warning: 234 179 8; --c-error: 239 68 68; --c-info: 14 165 233;
  --c-success-fg: 74 222 128; --c-warning-fg: 252 211 77; --c-error-fg: 252 165 165; --c-info-fg: 125 211 252;
  --c-scrim: 0 0 0;
}
```

  `styles.css`: tambahkan `@import './theme/tokens.css';` di atas `@tailwind`, ganti `@apply bg-background text-navy …` menjadi `@apply bg-background text-fg font-body antialiased;`, `h1,h2,h3 { @apply font-headline font-bold text-fg; }`, dan outline fokus `rgb(var(--c-accent))`.

- [ ] **Step 4: `tailwind.config.js`** — ganti blok `colors` (hapus `navy`, `sage`, `slate`) dengan:

```js
const v = (n) => `rgb(var(--c-${n}) / <alpha-value>)`;
colors: {
  background: v('background'), surface: { DEFAULT: v('surface'), 2: v('surface-2') },
  line: v('line'), divider: v('divider'),
  fg: { DEFAULT: v('fg'), muted: v('fg-muted'), subtle: v('fg-subtle') },
  primary: { DEFAULT: v('primary'), hover: v('primary-hover') }, 'on-primary': v('on-primary'),
  hero: v('hero'), 'on-hero': v('on-hero'),
  accent: { DEFAULT: v('accent'), hover: v('accent-hover'), fg: v('accent-fg') }, 'on-accent': v('on-accent'),
  status: {
    success: { DEFAULT: v('success'), fg: v('success-fg') }, warning: { DEFAULT: v('warning'), fg: v('warning-fg') },
    error: { DEFAULT: v('error'), fg: v('error-fg') }, info: { DEFAULT: v('info'), fg: v('info-fg') }
  },
  scrim: v('scrim')
}
```

  Kelas `bg-surface-2` memakai kunci `surface.2`; `bg-surface` tetap `surface.DEFAULT`.
- [ ] **Step 5: `scripts/codemod-theme.mjs`** — jalankan **satu kali**. Aturan urut: (a) untuk tiap literal string (`'…'`, `"…"`, `` `…` ``) yang memuat `bg-navy` **dan** `text-white`, ganti keduanya menjadi `bg-primary` dan `text-on-primary`; sama untuk `bg-sage` + `text-white` → `bg-accent` + `text-on-accent`; (b) penggantian global sesuai tabel pemetaan di V2 INDEX §3 (urutan: yang lebih spesifik dahulu, mis. `hover:bg-navy-hover` sebelum `bg-navy`). Cetak jumlah penggantian per berkas.

```js
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'src/renderer/src';
const PAIRS = [['bg-navy', 'bg-primary', 'text-on-primary'], ['bg-sage', 'bg-accent', 'text-on-accent']];
const GLOBAL = [
  [/\bhover:bg-navy-hover\b/g, 'hover:bg-primary-hover'], [/\bhover:bg-sage-dark\b/g, 'hover:bg-accent-hover'],
  [/\bbg-navy\/55\b/g, 'bg-scrim/55'], [/\bbg-navy\/(\d+)\b/g, 'bg-scrim/$1'],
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
    for (const [from, to, onTo] of PAIRS) if (b.includes(from) && /\btext-white\b/.test(b)) b = b.replace(new RegExp(`\\b${from}\\b`, 'g'), to).replace(/\btext-white\b/g, onTo);
    return q + b + q;
  });
  for (const [re, to] of GLOBAL) s = s.replace(re, to);
  if (s !== before) { writeFileSync(f, s); console.log('diubah:', f); }
}
```

- [ ] **Step 6: Jalankan codemod** `node scripts/codemod-theme.mjs`, lalu **tinjau sisa manual** yang ditunjukkan guard (`npx vitest run tests/theme/no-legacy-colors.test.ts`). Penanganan manual yang pasti diperlukan:
  - `ProfitHero.tsx`: kartu → `bg-hero text-on-hero`; teks `text-slate-300`/`#86EFAC`/`#FCA5A5`/`#FDE68A` → `text-on-hero/80`, `text-status-success`, `text-status-error`, `text-status-warning` (di atas `bg-hero`).
  - `TrendChart.tsx`: `fill="#059669"` → `fill="rgb(var(--c-accent))"`; batang keluar `#CBD5E1` → `rgb(var(--c-line))`; `stroke="#F1F5F9"`/`#E2E8F0` → `rgb(var(--c-divider))`/`rgb(var(--c-line))`; legenda `bg-[#CBD5E1]` → `bg-line`.
  - `StatusBadge.tsx`: peta `TONES` → `bg-status-success/15 text-status-success-fg`, dst.
  - `Toast.tsx`: `text-[#86EFAC]` → `text-accent` (toast `bg-primary text-on-primary`).
  - `text-white` tersisa di kartu non-hero → `text-on-primary` atau `text-on-accent` sesuai latar.
- [ ] **Step 7: Jalankan** `npx vitest run tests/theme tests/copy tests/renderer` → PASS; `npm run typecheck`; `npx electron-vite build` (memastikan Tailwind menerima token). Periksa visual sekali: `npm run dev`, tema terang harus tampak sama seperti sebelumnya (kecuali tombol hijau sedikit lebih gelap — DV-3).
- [ ] **Step 8: Commit** — `git add -A && git commit -m "feat(theme): token warna semantik, pemetaan tailwind, codemod, guard warna"`

**Verify:** `npx vitest run tests/theme`. **Impacts:** `tests/renderer` dan `tests/copy` (jalankan sekali).

---

## U1.2 ThemeStore, pemilih tema, tes kontras 🟡

**Butuh:** U1.1

**Files:**
- Create: `src/renderer/src/theme/theme.ts`, `src/renderer/src/components/settings/ThemePicker.tsx`
- Modify: `src/renderer/src/main.tsx` (terapkan tema sebelum `createRoot`)
- Test: `tests/theme/theme.test.ts`, `tests/theme/contrast.test.ts`, `tests/theme/theme-picker.test.tsx`

**Interfaces — Produces:** `ThemePref`, `resolveTheme`, `applyTheme`, `loadThemePref`, `useTheme` (V2 INDEX §3).

- [ ] **Step 1: Tes** — `tests/theme/theme.test.ts` (`// @vitest-environment jsdom`):

```ts
// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme, loadThemePref, resolveTheme } from '@renderer/theme/theme';

beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute('data-theme'); });

describe('theme', () => {
  it('resolveTheme: system mengikuti preferensi OS, selain itu tetap', () => {
    expect(resolveTheme('system', true)).toBe('dark'); expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark'); expect(resolveTheme('light', true)).toBe('light');
  });
  it('loadThemePref: bawaan system; nilai tidak valid diabaikan', () => {
    expect(loadThemePref()).toBe('system');
    localStorage.setItem('kerabat.theme', 'dark'); expect(loadThemePref()).toBe('dark');
    localStorage.setItem('kerabat.theme', 'ungu'); expect(loadThemePref()).toBe('system');
  });
  it('applyTheme menulis data-theme, menyimpan pilihan, dan mengembalikan tema efektif', () => {
    expect(applyTheme('dark')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('kerabat.theme')).toBe('dark');
    expect(applyTheme('light')).toBe('light'); expect(document.documentElement.dataset.theme).toBe('light');
  });
});
```

`tests/theme/contrast.test.ts` — membaca `tokens.css`, menghitung kontras WCAG untuk pasangan teks/latar di **kedua** tema (ambang 4,5). Status memakai warna isi 15% di atas `surface`:

```ts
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
```

  Bila ada pasangan gagal: ubah token minimal (gelapkan di tema terang / terangkan di tema gelap) dan **perbarui tabel token di V2 INDEX §3**; jangan menurunkan ambang.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: `theme.ts`:**

```ts
import { create } from 'zustand';

export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'kerabat.theme';
const prefersDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

export const resolveTheme = (pref: ThemePref, systemDark: boolean): 'light' | 'dark' => (pref === 'system' ? (systemDark ? 'dark' : 'light') : pref);
export function loadThemePref(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}
export function applyTheme(pref: ThemePref): 'light' | 'dark' {
  const resolved = resolveTheme(pref, prefersDark());
  document.documentElement.dataset.theme = resolved;
  localStorage.setItem(KEY, pref);
  return resolved;
}
export const useTheme = create<{ pref: ThemePref; resolved: 'light' | 'dark'; setPref: (p: ThemePref) => void }>((set) => ({
  pref: 'system', resolved: 'light',
  setPref: (pref) => set({ pref, resolved: applyTheme(pref) })
}));
/** Panggil sekali sebelum render pertama; mengikuti perubahan tema OS saat pilihan = system. */
export function initTheme(): void {
  const pref = loadThemePref();
  useTheme.setState({ pref, resolved: applyTheme(pref) });
  if (typeof matchMedia === 'function') matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (useTheme.getState().pref === 'system') useTheme.setState({ resolved: applyTheme('system') });
  });
}
```

  `main.tsx`: `import { initTheme } from './theme/theme'; initTheme();` sebelum `createRoot`.
- [ ] **Step 4: `ThemePicker.tsx` + tes** (`theme-picker.test.tsx`): tiga tombol `ChipGroup` berlabel **Ikuti perangkat**, **Terang**, **Gelap** (`aria-label="Tema tampilan"`); klik "Gelap" → `document.documentElement.dataset.theme === 'dark'` dan `localStorage['kerabat.theme'] === 'dark'`; pilihan aktif ber-`aria-pressed`.
- [ ] **Step 5: Jalankan** `npx vitest run tests/theme` → PASS. **Step 6: Commit** — `git add -A && git commit -m "feat(theme): preferensi tema terang/gelap/sistem dan tes kontras WCAG"`

**Verify:** `npx vitest run tests/theme`. **Impacts:** `tests/renderer/ui-kit.test.tsx` bila `ChipGroup` berubah.

**Gate U1:** V2 INDEX §5.

---

## U2.1 Migrasi 005, profil + logo di `BusinessService`, IPC 🟡

**Butuh:** — (paralel dengan U1)

**Files:**
- Create: `src/main/database/migrations/005_business_profile.sql`
- Modify: `src/shared/schemas/business.ts`, `src/shared/types.ts` (`BusinessHeader`), `src/main/services/business.service.ts`, `src/shared/ipc/cash.ts`, `src/main/ipc/cash.ipc.ts`
- Test: `tests/business/profile.test.ts`, `tests/business/profile-ipc.test.ts`

`005_business_profile.sql`:

```sql
ALTER TABLE businesses ADD COLUMN email TEXT;
ALTER TABLE businesses ADD COLUMN logo_data TEXT;
```

**Interfaces — Produces:**

```ts
// schemas/business.ts
export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Isi nama usaha').max(80),
  businessType: z.enum(['RETAIL', 'SERVICE', 'F&B', 'OTHER']),
  address: z.string().trim().max(200).nullable(),
  phone: z.string().trim().max(30).regex(/^[0-9+()\-\s]*$/, 'Nomor telepon tidak valid').nullable(),
  email: z.union([z.literal(''), z.string().trim().email().max(100)]).nullable()
}).partial();
export const MAX_LOGO_BYTES = 300 * 1024;
// business.service.ts
interface BusinessProfile { …sebelumnya; email: string | null; logoDataUrl: string | null }
updateProfile(ctx: Ctx, patch: z.input<typeof UpdateProfileSchema>): BusinessProfile      // '' → NULL
setLogo(ctx: Ctx, dataUrl: string | null): BusinessProfile                                  // null = hapus
getHeader(): BusinessHeader | null
// kanal baru (cash.ts): 'business:updateProfile' (UpdateProfileSchema → BusinessProfile), 'business:setLogo' ({ dataUrl: string | null } → BusinessProfile)
```

Aturan `setLogo`: harus `data:image/png;base64,…` atau `data:image/jpeg;base64,…`; byte hasil dekode ≤ `MAX_LOGO_BYTES`; **magic bytes** harus cocok dengan tipe yang diklaim (PNG `89 50 4E 47`, JPEG `FF D8 FF`) — selain itu `VALIDATION_ERROR` (SVG ditolak karena dapat memuat skrip).

- [ ] **Step 1: Tes** — `tests/business/profile.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { BusinessService } from '@main/services/business.service';
import { createTestDb } from '../helpers/db';
import { expectCode } from '../helpers/expect-code';

const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
function setup() { const db = createTestDb(); const svc = new BusinessService(db); const ctx = svc.setup({ name: 'Toko Berkah', businessType: 'RETAIL' }); return { db, svc, ctx }; }

describe('profil usaha', () => {
  it('updateProfile menyimpan alamat, telepon, email; string kosong menjadi NULL', () => {
    const { svc, ctx } = setup();
    const p = svc.updateProfile(ctx, { name: 'Toko Berkah Jaya', address: 'Jl. Merdeka 1', phone: '0812-3456', email: 'toko@contoh.id' });
    expect(p).toMatchObject({ name: 'Toko Berkah Jaya', address: 'Jl. Merdeka 1', phone: '0812-3456', email: 'toko@contoh.id' });
    expect(svc.updateProfile(ctx, { email: '' }).email).toBeNull();
  });
  it('menolak nama kosong, telepon berhuruf, dan email salah', () => {
    const { svc, ctx } = setup();
    expect(() => svc.updateProfile(ctx, { name: '   ' })).toThrow();
    expect(() => svc.updateProfile(ctx, { phone: 'abc' })).toThrow();
    expect(() => svc.updateProfile(ctx, { email: 'bukan-email' })).toThrow();
  });
  it('setLogo menerima PNG valid, getHeader memuatnya, null menghapus', () => {
    const { svc, ctx } = setup();
    expect(svc.setLogo(ctx, PNG_1PX).logoDataUrl).toBe(PNG_1PX);
    expect(svc.getHeader()).toMatchObject({ name: 'Toko Berkah', logoDataUrl: PNG_1PX });
    expect(svc.setLogo(ctx, null).logoDataUrl).toBeNull();
  });
  it('setLogo menolak SVG, tipe palsu, data bukan gambar, dan ukuran > 300 KB', () => {
    const { svc, ctx } = setup();
    expectCode(() => svc.setLogo(ctx, 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), 'VALIDATION_ERROR');
    expectCode(() => svc.setLogo(ctx, 'data:image/png;base64,' + Buffer.from('bukan png').toString('base64')), 'VALIDATION_ERROR');
    expectCode(() => svc.setLogo(ctx, 'https://contoh.id/logo.png'), 'VALIDATION_ERROR');
    const big = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(301 * 1024)]).toString('base64');
    expectCode(() => svc.setLogo(ctx, `data:image/png;base64,${big}`), 'VALIDATION_ERROR');
  });
  it('getProfile membaca kolom baru dan getHeader null sebelum setup', () => {
    const db = createTestDb(); expect(new BusinessService(db).getHeader()).toBeNull();
    const { svc } = setup(); expect(svc.getProfile()).toMatchObject({ email: null, logoDataUrl: null });
  });
});
```

  `tests/business/profile-ipc.test.ts` (pola `fakeRegistrar` + `registerCash`): `business:updateProfile` lalu `business:getProfile` mengembalikan nilai baru; `business:setLogo` dengan SVG → `VALIDATION_ERROR`; payload `email: 'x'` → `VALIDATION_ERROR`.
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** `getProfile`/`updateProfile` memetakan `email`, `logo_data`; `getHeader()` = `{ name, address, phone, email, logoDataUrl }`. Validasi `setLogo`: `/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/`, `Buffer.from(b64, 'base64')`, cek panjang dan magic bytes. Hapus `updateProfile` lama bertipe sempit bila bentrok dengan tes lama.
- [ ] **Step 4: Jalankan** `npx vitest run tests/business tests/cash/ipc.test.ts tests/database/schema.test.ts` → PASS (jumlah tabel tetap 27; `ALTER` tidak menambah tabel).
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat(business): profil usaha (email, logo) dan kanal ipc"`

**Verify:** `npx vitest run tests/business`. **Impacts:** `tests/cash/ipc.test.ts`, `tests/database/schema.test.ts`, `tests/backup/restore.test.ts` (migrasi baru ikut dijalankan pada pemulihan; jalankan sekali).

---

## U2.2 Halaman Pengaturan: Profil Usaha, Tampilan; Header memakai profil 🟡

**Butuh:** U1.2, U2.1

**Files:**
- Create: `src/renderer/src/lib/logo.ts`, `src/renderer/src/components/settings/ProfileForm.tsx`, `LogoUploader.tsx`, `src/renderer/src/pages/SettingsPage.tsx`
- Modify: `src/renderer/src/components/layout/Header.tsx`, `src/renderer/src/App.tsx` (halaman `settings` → `SettingsPage`), `src/renderer/src/pages/HealthPage.tsx` (jadikan komponen `SystemInfo` kecil, atau pindahkan teksnya ke `SettingsPage`)
- Test: `tests/settings/logo.test.ts`, `tests/settings/profile-form.test.tsx`, `tests/settings/header.test.tsx`; perbarui `tests/renderer/app-shell.test.tsx` bila perlu

**Interfaces — Produces:**

```ts
// lib/logo.ts
export const LOGO_MAX_PX = 256;
export function fitSize(w: number, h: number, max?: number): { w: number; h: number };     // skala turun, jaga rasio, tidak memperbesar
export async function resizeToDataUrl(file: File, max?: number): Promise<string>;           // canvas → PNG data URL (tidak diuji di jsdom)
// ProfileForm props: { profile: BusinessProfile; onSaved(): void }
// LogoUploader props: { logo: string | null; resize?: (f: File) => Promise<string>; onChange(dataUrl: string | null): void }
```

Tata letak `SettingsPage` (tanpa scroll halaman; DV-5): grid 2 kolom — kiri **Profil Usaha** (nama, jenis usaha, alamat, telepon, email, logo + pratinjau, tombol **Simpan**), kanan atas **Tampilan** (`ThemePicker` + keterangan), kanan tengah **Keamanan** (`SecuritySettings` ada), kanan bawah **Info sistem** (teks `Skema versi N, M tabel` agar tes lama tetap lulus). Tahun buku ditampilkan **hanya baca** ("Tahun buku dimulai bulan X", DV-8).

- [ ] **Step 1: Tes** — `tests/settings/logo.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { fitSize } from '@renderer/lib/logo';

describe('fitSize', () => {
  it('mengecilkan sisi terpanjang ke 256 dengan rasio tetap', () => {
    expect(fitSize(1024, 512)).toEqual({ w: 256, h: 128 });
    expect(fitSize(300, 900)).toEqual({ w: 85, h: 256 });
  });
  it('tidak memperbesar gambar kecil', () => { expect(fitSize(100, 50)).toEqual({ w: 100, h: 50 }); });
});
```

  `profile-form.test.tsx` (jsdom, `invoke` dimock): nama kosong → pesan `Isi nama usaha.` dan `business:updateProfile` tidak dipanggil; isian valid → `invoke('business:updateProfile', { name, businessType, address, phone, email })`; sukses → `onSaved` dipanggil dan toast "Profil usaha disimpan"; email salah → pesan `Email tidak valid.`. `LogoUploader` dengan `resize` palsu: memilih berkas → `onChange('data:image/png;base64,AAA')`; tombol **Hapus logo** → `onChange(null)`; berkas > 5 MB → pesan `Berkas terlalu besar (maks 5 MB).` tanpa memanggil `resize`.  `header.test.tsx`: dengan profil `{ name: 'Toko Berkah', logoDataUrl: 'data:image/png;base64,AAA' }` Header menampilkan teks "Toko Berkah" dan `<img alt="Logo usaha">`; tanpa logo hanya teks nama (inisial dalam lingkaran sebagai pengganti).
- [ ] **Step 2: Jalankan, gagal.** **Step 3: Implementasi.** `resizeToDataUrl`: `createImageBitmap(file)` → `canvas` ukuran `fitSize` → `toDataURL('image/png')`; bila hasil > 300 KB turunkan ke `image/jpeg` kualitas 0,85. Validasi form di sisi klien memakai pesan di atas; kirim `null` untuk bidang kosong. `Header`: ambil `business:getProfile`, muat ulang saat `useDataVersion` naik; profil disimpan memanggil `useDataVersion.getState().bump()`.
- [ ] **Step 4: Jalankan** `npx vitest run tests/settings tests/renderer/app-shell.test.tsx tests/copy` → PASS (guard istilah: tidak boleh memuat kata terlarang).
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat(settings): halaman pengaturan dengan profil usaha, logo, tema; header memakai profil"`

**Verify:** `npx vitest run tests/settings`. **Impacts:** `tests/renderer/app-shell.test.tsx`, `tests/copy/jargon.test.ts` (sekali).

**Gate U2:** V2 INDEX §5.
