import { AppError } from '@shared/errors';
import type { BrandRegistry } from '../services/brands/brand-registry';
import type { Register } from './router';

export interface BrandsDeps {
  /** Nama usaha dari DB aktif; undefined bila usaha belum disiapkan. */
  currentName(): string | undefined;
  setBusinessName(file: string, name: string, isActive: boolean): void;
  relaunch(): void;
}

export function registerBrands(register: Register, registry: BrandRegistry, deps: BrandsDeps): void {
  register('brands:list', () => {
    const n = deps.currentName();
    if (n) registry.syncName(registry.active().id, n);
    return registry.list().map(({ id, name, active, missing }) => ({ id, name, active, missing }));
  });
  register('brands:switch', ({ id }) => {
    if (id === registry.active().id) return null;
    registry.switchTo(id); deps.relaunch(); return null;
  });
  register('brands:create', ({ name }) => {
    const b = registry.create(name);
    registry.switchTo(b.id); deps.relaunch();
    return { id: b.id };
  });
  register('brands:rename', ({ id, name }) => {
    const b = registry.rename(id, name);
    deps.setBusinessName(registry.dbFile(b), b.name, id === registry.active().id);
    return null;
  });
  register('brands:delete', ({ id, confirmName }) => {
    const b = registry.get(id);
    if (!b) throw new AppError('NOT_FOUND', 'Usaha tidak ditemukan', { id });
    if (confirmName.trim().toLowerCase() !== b.name.toLowerCase()) throw new AppError('VALIDATION_ERROR', 'Nama yang diketik tidak cocok');
    registry.remove(id);
    return null;
  });
}
