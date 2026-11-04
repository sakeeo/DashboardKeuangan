import { describe, expect, it } from 'vitest';
import { fitSize } from '@renderer/lib/logo';

describe('fitSize', () => {
  it('mengecilkan sisi terpanjang ke 256 dengan rasio tetap', () => {
    expect(fitSize(1024, 512)).toEqual({ w: 256, h: 128 });
    expect(fitSize(300, 900)).toEqual({ w: 85, h: 256 });
  });
  it('tidak memperbesar gambar kecil', () => { expect(fitSize(100, 50)).toEqual({ w: 100, h: 50 }); });
});
