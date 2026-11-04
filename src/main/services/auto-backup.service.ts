import type { Ctx, IsoDate } from '@shared/types';
import type { BackupResult, BackupService } from './backup.service';
import type { SettingsService } from './settings.service';

export class AutoBackupService {
  constructor(private readonly settings: SettingsService, private readonly backup: BackupService) {}

  /** Cadangan senyap maksimal sekali per hari (BACKUP_AND_RECOVERY skenario C). */
  async runIfDue(ctx: Ctx, today: IsoDate, stamp: string): Promise<'SKIPPED' | BackupResult> {
    if (this.settings.get(ctx, 'backup.auto.enabled', '1') !== '1') return 'SKIPPED';
    if (this.settings.get(ctx, 'backup.auto.lastRunDate', '') === today) return 'SKIPPED';
    const result = await this.backup.create(ctx, 'AUTOMATIC', stamp);
    this.settings.set(ctx, 'backup.auto.lastRunDate', today);
    this.prune(ctx);
    return result;
  }

  /** Menyimpan N cadangan otomatis terbaru (bawaan 30); cadangan manual tidak pernah dihapus. */
  prune(ctx: Ctx): number {
    const keep = Math.max(1, Number(this.settings.get(ctx, 'backup.retention', '30')) || 30);
    const old = this.backup.list().filter((r) => r.type === 'AUTOMATIC' && r.status === 'SUCCESS').slice(keep);
    for (const r of old) this.backup.delete(r.id);
    return old.length;
  }
}
