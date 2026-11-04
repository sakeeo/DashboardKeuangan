export interface ReportLine { accountId: string; code: string; name: string; amount: number }
export interface Section { lines: ReportLine[]; total: number }

export const section = (lines: ReportLine[]): Section => ({ lines, total: lines.reduce((s, l) => s + l.amount, 0) });
