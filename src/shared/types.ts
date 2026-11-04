export type Rupiah = number;      // integer >= 0 kecuali disebut "delta"
export type IsoDate = string;     // 'YYYY-MM-DD'
export interface Ctx { businessId: string; userId: string | null }
export type SourceModule = 'TRANSACTION' | 'INVOICE' | 'BILL' | 'SETTLEMENT' | 'DEPRECIATION' | 'CLOSING' | 'MANUAL';
export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
export type CashFlowActivity = 'OPERATING' | 'INVESTING' | 'FINANCING' | 'NONE';
export interface JournalLineInput { accountId: string; debit: Rupiah; credit: Rupiah; description?: string }
export interface JournalEntryInput {
  businessId: string; date: IsoDate; description: string; sourceModule: SourceModule;
  transactionId?: string | null; createdBy?: string | null;
}
export interface PostedJournal { id: string; journalNumber: string }
export interface IpcResponse<T> { success: boolean; data?: T; error?: { code: string; message: string; details?: unknown } }

/** Data kop laporan dari profil usaha. */
export interface BusinessHeader {
  name: string; address: string | null; phone: string | null; email: string | null; logoDataUrl: string | null;
}
