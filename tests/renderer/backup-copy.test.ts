import { describe, expect, it } from 'vitest';
import { backupStatus } from '@renderer/lib/backup-copy';

const now = new Date(2026, 10, 4, 13, 30);

describe('backupStatus', () => {
  it('belum pernah', () => { expect(backupStatus(null, now)).toEqual({ tone: 'none', text: 'Belum pernah dicadangkan' }); });
  it('hari ini dan kemarin', () => {
    expect(backupStatus(new Date(2026, 10, 4, 10, 15), now)).toEqual({ tone: 'ok', text: 'Dicadangkan hari ini, 10.15' });
    expect(backupStatus(new Date(2026, 10, 3, 19, 30), now)).toEqual({ tone: 'ok', text: 'Dicadangkan kemarin, 19.30' });
  });
  it('beberapa hari lalu aman, lebih dari 7 hari peringatan', () => {
    expect(backupStatus(new Date(2026, 10, 1, 9, 0), now)).toEqual({ tone: 'ok', text: 'Dicadangkan 3 hari lalu' });
    expect(backupStatus(new Date(2026, 9, 25, 9, 0), now)).toEqual({ tone: 'warn', text: 'Sudah 10 hari belum dicadangkan' });
  });
});
