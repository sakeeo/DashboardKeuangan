import { describe, expect, it } from 'vitest';
import { ADVANCE_EXPORTS, CHANNEL_RULES } from '@main/services/license/channel-rules';
import { api } from '@shared/ipc';

const advance = (Object.keys(CHANNEL_RULES) as (keyof typeof CHANNEL_RULES)[]).filter((c) => CHANNEL_RULES[c].minPlan === 'advance').sort();

describe('CHANNEL_RULES', () => {
  it('mencakup semua channel api', () => {
    expect(Object.keys(CHANNEL_RULES).sort()).toEqual(Object.keys(api).sort());
  });
  it('daftar khusus Advance sama dengan spec', () => {
    expect(advance).toEqual([
      'asset:register', 'asset:suggestAccounts', 'brands:create', 'budget:remove', 'budget:set',
      'coa:createAccount', 'coa:rename', 'coa:setActive',
      'journal:getLines', 'journal:list', 'journal:postManual', 'journal:reverse',
      'ledger:get', 'period:lock', 'period:unlock',
      'reconciliation:mark', 'reconciliation:statement', 'reconciliation:summary', 'reconciliation:unmark',
      'report:trialBalance'
    ]);
  });
  it('tutup buku, daftar periode, dan aset lama tetap Basic', () => {
    for (const c of ['fiscal:close', 'period:list', 'asset:list', 'asset:runDepreciation', 'asset:dispose', 'budget:vsActual'] as const) {
      expect(CHANNEL_RULES[c].minPlan).toBe('basic');
    }
  });
  it('channel yang tetap boleh saat hanya baca', () => {
    for (const c of ['backup:create', 'backup:restore', 'backup:restoreLatest', 'backup:setSettings', 'export:report', 'brands:switch', 'license:activate', 'auth:setPin'] as const) {
      expect(CHANNEL_RULES[c].write).toBe(false);
    }
  });
  it('channel tulis yang disebut spec', () => {
    for (const c of ['data:reset', 'asset:runDepreciation', 'brands:create', 'brands:rename', 'brands:delete', 'business:setup'] as const) {
      expect(CHANNEL_RULES[c].write).toBe(true);
    }
  });
  it('jenis ekspor khusus Advance', () => {
    expect([...ADVANCE_EXPORTS].sort()).toEqual(['ledger', 'trialBalance']);
  });
});
