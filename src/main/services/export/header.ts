import type { BusinessHeader } from '@shared/types';

/** Teks kop laporan dari profil usaha: nama + baris alamat dan kontak (entri kosong dibuang). */
export function headerLines(h: BusinessHeader): { name: string; lines: string[] } {
  const contact = [h.phone, h.email].filter((v): v is string => !!v && v.trim() !== '').join(' · ');
  const lines = [h.address, contact].filter((v): v is string => !!v && v.trim() !== '');
  return { name: h.name, lines };
}

/** Dekode data URL gambar (PNG/JPEG) menjadi bytes; null bila tidak valid. */
export function decodeLogo(dataUrl: string | null): { buffer: Buffer; extension: 'png' | 'jpeg' } | null {
  if (!dataUrl) return null;
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  return { buffer: Buffer.from(m[2], 'base64'), extension: m[1] as 'png' | 'jpeg' };
}
