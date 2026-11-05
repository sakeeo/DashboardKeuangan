import type { ApiChannel } from '@shared/ipc';
import type { PaidPlan } from '@shared/license';

/** `write: true` berarti diblokir saat hanya baca. Cadangan, ekspor, dan PIN sengaja `false`. */
export interface ChannelRule { minPlan: PaidPlan; write: boolean }

const read: ChannelRule = { minPlan: 'basic', write: false };
const write: ChannelRule = { minPlan: 'basic', write: true };
const advRead: ChannelRule = { minPlan: 'advance', write: false };
const advWrite: ChannelRule = { minPlan: 'advance', write: true };

/** Tipe Record membuat channel baru gagal dikompilasi sampai diklasifikasikan. */
export const CHANNEL_RULES: Record<ApiChannel, ChannelRule> = {
  'system:getSchemaVersion': read,
  'license:status': read, 'license:activate': read,
  'auth:status': read, 'auth:verify': read, 'auth:lock': read, 'auth:setPin': read, 'auth:disable': read,
  'backup:create': read, 'backup:list': read, 'backup:getSettings': read, 'backup:setSettings': read,
  'backup:verify': read, 'backup:restore': read, 'backup:restoreLatest': read, 'data:reset': write,
  'brands:list': read, 'brands:switch': read, 'brands:create': advWrite, 'brands:rename': write, 'brands:delete': write,
  'dashboard:getSummary': read,
  'business:getProfile': read, 'business:setup': write, 'business:updateProfile': write, 'business:setLogo': write,
  'business:loadSampleData': write, 'business:completeSetup': write,
  'coa:getAccounts': read, 'category:list': read,
  'financialAccount:list': read, 'financialAccount:create': write, 'financialAccount:deactivate': write,
  'openingBalance:post': write,
  'transaction:create': write, 'transaction:reverse': write, 'transaction:list': read,
  'reconciliation:statement': advRead, 'reconciliation:summary': advRead, 'reconciliation:mark': advWrite, 'reconciliation:unmark': advWrite,
  'party:list': read, 'party:create': write, 'party:update': write, 'party:deactivate': write,
  'invoice:create': write, 'invoice:get': read, 'invoice:list': read, 'invoice:void': write,
  'bill:create': write, 'bill:get': read, 'bill:list': read, 'bill:void': write,
  'settlement:pay': write, 'settlement:list': read, 'settlement:reverse': write,
  'billing:pdf': read,
  'aging:get': read, 'attention:list': read,
  'equity:injectCapital': write, 'equity:withdrawDrawings': write,
  'asset:list': read, 'asset:suggestAccounts': advRead, 'asset:register': advWrite, 'asset:runDepreciation': write, 'asset:dispose': write,
  'budget:set': advWrite, 'budget:remove': advWrite, 'budget:vsActual': read,
  'report:profitLoss': read, 'report:balanceSheet': read, 'report:cashFlow': read, 'report:trialBalance': advRead,
  'ledger:get': advRead,
  'coa:createAccount': advWrite, 'coa:rename': advWrite, 'coa:setActive': advWrite,
  'journal:list': advRead, 'journal:getLines': advRead, 'journal:postManual': advWrite, 'journal:reverse': advWrite,
  'period:list': read, 'period:lock': advWrite, 'period:unlock': advWrite,
  'fiscal:close': write, 'fiscal:list': read,
  'export:report': read
};

/** Jenis `export:report` yang memerlukan Advance. Ekspor `budget` tetap terbuka di Basic. */
export const ADVANCE_EXPORTS: ReadonlySet<string> = new Set(['trialBalance', 'ledger']);
