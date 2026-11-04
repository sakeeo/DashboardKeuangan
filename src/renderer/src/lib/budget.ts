export type BudgetLevel = 'OK' | 'WARN' | 'OVER';

export function budgetLabel(level: BudgetLevel): string {
  return { OK: 'Aman', WARN: 'Hampir habis', OVER: 'Melebihi anggaran' }[level];
}

export function budgetColor(level: BudgetLevel): 'success' | 'warning' | 'error' {
  return { OK: 'success', WARN: 'warning', OVER: 'error' }[level] as 'success' | 'warning' | 'error';
}
