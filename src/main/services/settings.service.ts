import type Database from 'better-sqlite3';
import type { Ctx } from '@shared/types';

export class SettingsService {
  constructor(private readonly db: Database.Database) {}

  get(ctx: Ctx, key: string, fallback: string): string {
    const v = this.db.prepare('SELECT setting_value FROM app_settings WHERE business_id = ? AND setting_key = ?').pluck().get(ctx.businessId, key);
    return (v as string | undefined) ?? fallback;
  }

  set(ctx: Ctx, key: string, value: string): void {
    this.db.prepare(`INSERT INTO app_settings (business_id, setting_key, setting_value) VALUES (?, ?, ?)
      ON CONFLICT(business_id, setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`).run(ctx.businessId, key, value);
  }
}
