import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import type { LicenseState } from './entitlement';

const schema = z.object({ trialStartedAt: z.string().datetime(), lastSeen: z.string().datetime(), key: z.string().nullable(), basicBrandId: z.string().nullable() });

export class LicenseStore {
  constructor(private readonly file: string) {}

  /** Berkas tidak ada: trial baru dimulai. Berkas rusak: null dan berkas dibiarkan. */
  load(now: Date): LicenseState | null {
    if (!existsSync(this.file)) {
      const state: LicenseState = { trialStartedAt: now.toISOString(), lastSeen: now.toISOString(), key: null, basicBrandId: null };
      this.save(state);
      return state;
    }
    try { return schema.parse(JSON.parse(readFileSync(this.file, 'utf8'))); } catch { return null; }
  }

  /** Tulis lalu ganti nama agar mati listrik tidak meninggalkan berkas setengah jadi. */
  save(state: LicenseState): void {
    writeFileSync(`${this.file}.tmp`, JSON.stringify(state));
    renameSync(`${this.file}.tmp`, this.file);
  }
}
