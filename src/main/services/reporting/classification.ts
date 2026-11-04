import type { AccountType } from '@shared/types';

export type ProfitLossGroup = 'REVENUE' | 'COGS' | 'OPEX' | 'OTHER_INCOME' | 'OTHER_EXPENSE';
export type BalanceSheetGroup = 'CURRENT_ASSET' | 'FIXED_ASSET' | 'CURRENT_LIABILITY' | 'LONG_TERM_LIABILITY' | 'EQUITY';

export function classifyProfitLoss(code: string): ProfitLossGroup {
  switch (code[0]) {
    case '4': return 'REVENUE';
    case '5': return 'COGS';
    case '7': return 'OTHER_INCOME';
    case '8': return 'OTHER_EXPENSE';
    default: return 'OPEX';
  }
}

export function classifyBalanceSheet(code: string, type: AccountType): BalanceSheetGroup {
  if (type === 'ASSET') return code.startsWith('15') ? 'FIXED_ASSET' : 'CURRENT_ASSET';
  if (type === 'LIABILITY') return code.startsWith('22') ? 'LONG_TERM_LIABILITY' : 'CURRENT_LIABILITY';
  return 'EQUITY';
}
