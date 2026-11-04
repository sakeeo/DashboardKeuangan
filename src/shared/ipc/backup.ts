import { z } from 'zod';
import type { BackupResult, BackupRow } from '../../main/services/backup.service';
import type { VerifyResult } from '../../main/services/restore.service';
import { out } from './define';

const settings = { autoEnabled: z.boolean().optional(), retention: z.number().int().min(1).max(365).optional() };
export interface BackupSettings { autoEnabled: boolean; retention: number; lastRunDate: string | null }
export interface RestoreOutcome { restored: boolean; canceled?: boolean; safetyBackupPath?: string }

export const backupApi = {
  'backup:create': out<BackupResult>()(z.undefined()),
  'backup:list': out<BackupRow[]>()(z.undefined()),
  'backup:getSettings': out<BackupSettings>()(z.undefined()),
  'backup:setSettings': out<BackupSettings>()(z.object(settings)),
  'backup:verify': out<VerifyResult>()(z.object({ filePath: z.string() })),
  'backup:restore': out<RestoreOutcome>()(z.object({ filePath: z.string().optional() })),
  'backup:restoreLatest': out<RestoreOutcome>()(z.undefined()),
  'data:reset': out<{ safetyBackupPath: string | null }>()(z.undefined())
};
