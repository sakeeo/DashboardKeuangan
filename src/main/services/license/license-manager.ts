import { AppError } from '@shared/errors';
import type { ApiChannel } from '@shared/ipc';
import type { LicenseView } from '@shared/license';
import { checkChannel, resolveEntitlement, type Denied, type LicenseState } from './entitlement';
import { verifyLicenseKey, type LicensePayload } from './license-key';
import type { LicenseStore } from './license-store';

export interface LicenseManagerDeps {
  store: LicenseStore;
  publicKey: string;
  activeBrandId: string;
  brandIds(): string[];
  now(): Date;
}

export class LicenseManager {
  private state: LicenseState | null;
  private payload: LicensePayload | null = null;

  constructor(private readonly deps: LicenseManagerDeps) {
    this.state = deps.store.load(deps.now());
    if (this.state?.key) {
      try { this.payload = verifyLicenseKey(this.state.key, deps.publicKey); } catch { this.state = null; }
    }
    this.touch();
  }

  view(): LicenseView {
    return resolveEntitlement({ state: this.state, payload: this.payload, activeBrandId: this.deps.activeBrandId }, this.deps.now());
  }

  status(): LicenseView { this.touch(); return this.view(); }

  check(channel: ApiChannel, payload: unknown): Denied | null { return checkChannel(channel, payload, this.view()); }

  activate(key: string, brandId?: string): LicenseView {
    const next = verifyLicenseKey(key, this.deps.publicKey);
    if (next.plan === 'basic' && this.payload?.plan === 'advance') throw new AppError('LICENSE_DOWNGRADE', 'Kunci Advance sudah aktif. Kunci Basic tidak dipakai.');
    const nowIso = this.deps.now().toISOString();
    const base: LicenseState = this.state ?? { trialStartedAt: nowIso, lastSeen: nowIso, key: null, basicBrandId: null };
    const state: LicenseState = { ...base, key: key.trim(), basicBrandId: next.plan === 'basic' ? this.chooseBasicBrand(brandId) : null };
    this.deps.store.save(state);
    this.state = state; this.payload = next;
    return this.view();
  }

  private chooseBasicBrand(brandId?: string): string {
    const ids = this.deps.brandIds();
    const kept = this.state?.basicBrandId;
    if (kept && ids.includes(kept)) return kept;
    if (ids.length === 1) return ids[0]!;
    if (!brandId || !ids.includes(brandId)) throw new AppError('LICENSE_BRAND_REQUIRED', 'Pilih 1 usaha aktif untuk paket Basic.');
    return brandId;
  }

  private touch(): void {
    if (!this.state) return;
    const now = this.deps.now();
    if (now.getTime() <= new Date(this.state.lastSeen).getTime()) return;
    this.state = { ...this.state, lastSeen: now.toISOString() };
    try { this.deps.store.save(this.state); } catch { /* Gagal menulis tidak boleh menghentikan aplikasi. */ }
  }
}
