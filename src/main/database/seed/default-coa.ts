import type { AccountType, CashFlowActivity } from '@shared/types';

export interface CoaSeed { code: string; name: string; type: AccountType; normal: 'DEBIT' | 'CREDIT'; cf: CashFlowActivity; system: boolean }
const a = (code: string, name: string, type: AccountType, normal: 'DEBIT' | 'CREDIT', cf: CashFlowActivity, system = true): CoaSeed =>
  ({ code, name, type, normal, cf, system });

export const DEFAULT_COA: CoaSeed[] = [
  a('1101', 'Kas Tunai (Petty Cash)', 'ASSET', 'DEBIT', 'NONE'),
  a('1102', 'Kas Operasional / Toko', 'ASSET', 'DEBIT', 'NONE'),
  a('1201', 'Rekening Bank Utama', 'ASSET', 'DEBIT', 'NONE'),
  a('1202', 'Rekening Bank Cadangan', 'ASSET', 'DEBIT', 'NONE', false),
  a('1203', 'Dompet Digital (E-Wallet)', 'ASSET', 'DEBIT', 'NONE', false),
  a('1301', 'Piutang Usaha', 'ASSET', 'DEBIT', 'OPERATING'),
  a('1401', 'Persediaan Barang Dagang', 'ASSET', 'DEBIT', 'OPERATING'),
  a('1501', 'Peralatan & Mesin Usaha', 'ASSET', 'DEBIT', 'INVESTING'),
  a('1502', 'Akumulasi Penyusutan Peralatan', 'ASSET', 'CREDIT', 'INVESTING'),
  a('1503', 'Kendaraan Operasional', 'ASSET', 'DEBIT', 'INVESTING', false),
  a('1504', 'Akumulasi Penyusutan Kendaraan', 'ASSET', 'CREDIT', 'INVESTING', false),
  a('2101', 'Utang Usaha', 'LIABILITY', 'CREDIT', 'OPERATING'),
  a('2201', 'Utang Bank / Pinjaman Usaha', 'LIABILITY', 'CREDIT', 'FINANCING'),
  a('2301', 'Utang Gaji & Beban Akrual', 'LIABILITY', 'CREDIT', 'OPERATING'),
  a('3101', 'Modal Pemilik', 'EQUITY', 'CREDIT', 'FINANCING'),
  a('3201', 'Penarikan Pribadi (Prive)', 'EQUITY', 'DEBIT', 'FINANCING'),
  a('3301', 'Laba Ditahan', 'EQUITY', 'CREDIT', 'NONE'),
  a('4101', 'Pendapatan Penjualan Barang', 'REVENUE', 'CREDIT', 'OPERATING'),
  a('4201', 'Pendapatan Jasa / Layanan', 'REVENUE', 'CREDIT', 'OPERATING'),
  a('5101', 'Beban Pokok Penjualan (HPP)', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6101', 'Beban Gaji & Upah Karyawan', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6201', 'Beban Sewa Tempat Usaha', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6301', 'Beban Listrik, Air & Internet', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6401', 'Beban Pemasaran & Promosi', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('6501', 'Beban Penyusutan Aset Tetap', 'EXPENSE', 'DEBIT', 'NONE'),
  a('6901', 'Beban Operasional Lainnya', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('7101', 'Pendapatan Bunga Bank', 'REVENUE', 'CREDIT', 'OPERATING'),
  a('7201', 'Keuntungan Pelepasan Aset', 'REVENUE', 'CREDIT', 'INVESTING'),
  a('8101', 'Biaya Administrasi Bank', 'EXPENSE', 'DEBIT', 'OPERATING'),
  a('8201', 'Kerugian Pelepasan Aset', 'EXPENSE', 'DEBIT', 'INVESTING')
];
