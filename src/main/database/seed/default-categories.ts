export interface CategorySeed { name: string; type: 'INCOME' | 'EXPENSE'; code: string }

export const DEFAULT_CATEGORIES: CategorySeed[] = [
  { name: 'Penjualan barang', type: 'INCOME', code: '4101' },
  { name: 'Jasa / layanan', type: 'INCOME', code: '4201' },
  { name: 'Bunga bank', type: 'INCOME', code: '7101' },
  { name: 'Belanja stok barang', type: 'EXPENSE', code: '5101' },
  { name: 'Gaji karyawan', type: 'EXPENSE', code: '6101' },
  { name: 'Sewa tempat', type: 'EXPENSE', code: '6201' },
  { name: 'Listrik, air & internet', type: 'EXPENSE', code: '6301' },
  { name: 'Promosi', type: 'EXPENSE', code: '6401' },
  { name: 'Biaya admin bank', type: 'EXPENSE', code: '8101' },
  { name: 'Beli peralatan', type: 'EXPENSE', code: '1501' },
  { name: 'Pengeluaran lainnya', type: 'EXPENSE', code: '6901' }
];
