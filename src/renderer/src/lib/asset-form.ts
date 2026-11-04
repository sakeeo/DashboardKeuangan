export function validateAsset(d: { name: string; cost: number; residual: number; usefulLifeMonths: number }): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.name.trim()) e.name = 'Isi nama aset.';
  if (!(d.cost > 0)) e.cost = 'Isi harga beli lebih dari 0.';
  else if (d.residual >= d.cost) e.residual = 'Nilai sisa harus lebih kecil dari harga beli.';
  if (!(d.usefulLifeMonths > 0)) e.usefulLifeMonths = 'Isi umur pakai (bulan).';
  return e;
}
