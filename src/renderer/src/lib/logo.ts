export const LOGO_MAX_PX = 256;
const MAX_BYTES = 300 * 1024;

export function fitSize(w: number, h: number, max = LOGO_MAX_PX): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}

/** Kecilkan gambar lewat canvas → data URL PNG (JPEG bila PNG > 300 KB). Tidak diuji di jsdom. */
export async function resizeToDataUrl(file: File, max = LOGO_MAX_PX): Promise<string> {
  const bmp = await createImageBitmap(file);
  const { w, h } = fitSize(bmp.width, bmp.height, max);
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const png = canvas.toDataURL('image/png');
  if (Math.ceil((png.length * 3) / 4) <= MAX_BYTES) return png;
  return canvas.toDataURL('image/jpeg', 0.85);
}
