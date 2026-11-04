import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { AppError } from '@shared/errors';
import { DEFAULT_BRAND_NAME } from '@shared/ipc/brands';
import { newId } from '@main/utils/id';

export interface BrandEntry { id: string; name: string; dir: string }
export interface BrandInfo extends BrandEntry { active: boolean; missing: boolean }

const DB_NAME = 'kerabat_finance.db';
const DIR_RE = /^brands\/[A-Za-z0-9-]+$/;
const FileSchema = z.object({
  activeId: z.string(),
  brands: z.array(z.object({ id: z.string().min(1), name: z.string().min(1), dir: z.string().min(1) })).min(1)
});
type State = { activeId: string; brands: BrandEntry[] };

const FIRST: BrandEntry = { id: 'default', name: DEFAULT_BRAND_NAME, dir: '.' };

export class BrandRegistry {
  private state: State;
  private readonly file: string;

  constructor(private readonly root: string, private readonly genId: () => string = newId) {
    this.file = join(root, 'brands.json');
    this.state = this.load();
  }

  private folderExists(b: BrandEntry): boolean { return b.dir === '.' || existsSync(join(this.root, b.dir)); }
  private save(): void { writeFileSync(this.file, JSON.stringify(this.state, null, 2), 'utf8'); }

  private load(): State {
    let state: State | null = null;
    try {
      const parsed = FileSchema.parse(JSON.parse(readFileSync(this.file, 'utf8')));
      const ok = parsed.brands.every((b) => b.dir === '.' || DIR_RE.test(b.dir)) && parsed.brands.some((b) => b.id === parsed.activeId);
      if (ok) state = parsed;
    } catch { /* berkas belum ada atau rusak */ }
    if (!state) { state = { activeId: FIRST.id, brands: [{ ...FIRST }] }; mkdirSync(this.root, { recursive: true }); this.state = state; this.save(); return state; }
    const active = state.brands.find((b) => b.id === state!.activeId)!;
    if (!this.folderExists(active)) {
      state.activeId = (state.brands.find((b) => this.folderExists(b)) ?? state.brands[0]).id;
      this.state = state; this.save();
    }
    return state;
  }

  active(): BrandEntry { return this.state.brands.find((b) => b.id === this.state.activeId)!; }
  get(id: string): BrandEntry | undefined { return this.state.brands.find((b) => b.id === id); }
  list(): BrandInfo[] { return this.state.brands.map((b) => ({ ...b, active: b.id === this.state.activeId, missing: !this.folderExists(b) })); }
  dbFile(b: BrandEntry): string { return join(this.root, b.dir, DB_NAME); }
  backupDir(b: BrandEntry): string { return join(this.root, b.dir, 'backups'); }

  private cleanName(name: string, exceptId?: string): string {
    const n = name.trim();
    if (n.length < 1 || n.length > 80) throw new AppError('VALIDATION_ERROR', 'Nama usaha harus 1 sampai 80 karakter');
    if (this.state.brands.some((b) => b.id !== exceptId && b.name.toLowerCase() === n.toLowerCase())) throw new AppError('VALIDATION_ERROR', 'Nama usaha sudah dipakai');
    return n;
  }
  private need(id: string): BrandEntry {
    const b = this.get(id);
    if (!b) throw new AppError('NOT_FOUND', 'Usaha tidak ditemukan', { id });
    return b;
  }

  create(name: string): BrandEntry {
    const clean = this.cleanName(name);
    const id = this.genId();
    const entry: BrandEntry = { id, name: clean, dir: `brands/${id}` };
    mkdirSync(join(this.root, entry.dir), { recursive: true });
    this.state.brands.push(entry); this.save();
    return entry;
  }

  rename(id: string, name: string): BrandEntry {
    const b = this.need(id);
    b.name = this.cleanName(name, id); this.save();
    return b;
  }

  /** Menyelaraskan nama dari profil usaha di DB; tanpa pemeriksaan kembar, nama kosong diabaikan. */
  syncName(id: string, name: string): void {
    const b = this.get(id); const n = name.trim().slice(0, 80);
    if (!b || !n || b.name === n) return;
    b.name = n; this.save();
  }

  switchTo(id: string): void {
    const b = this.need(id);
    if (!this.folderExists(b)) throw new AppError('NOT_FOUND', 'Berkas usaha tidak ditemukan', { id });
    this.state.activeId = id; this.save();
  }

  remove(id: string): void {
    const b = this.need(id);
    if (id === this.state.activeId) throw new AppError('VALIDATION_ERROR', 'Usaha yang sedang dipakai tidak bisa dihapus');
    if (b.dir === '.') {
      for (const f of [DB_NAME, `${DB_NAME}-wal`, `${DB_NAME}-shm`]) rmSync(join(this.root, f), { force: true });
      rmSync(join(this.root, 'backups'), { recursive: true, force: true });
    } else rmSync(join(this.root, b.dir), { recursive: true, force: true });
    this.state.brands = this.state.brands.filter((x) => x.id !== id); this.save();
  }
}
