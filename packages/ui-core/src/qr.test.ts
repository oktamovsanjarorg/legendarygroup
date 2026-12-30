import { describe, expect, it } from 'vitest';
import { qrShape } from './qr.js';

/** Yoʻldan katakchalarni tiklash: SVG kutubxona matritsasi bilan aynan bir xilmi. */
function cells(path: string): Set<string> {
  const out = new Set<string>();
  for (const [, x, y, w] of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g))
    for (let i = 0; i < Number(w); i += 1) out.add(`${Number(x) + i},${y}`);
  return out;
}

describe('qrShape', () => {
  it('QR katakchalari kutubxona bergan matritsaga aynan mos', async () => {
    const url = `https://t.me/lg_test_bot?start=st_${'A'.repeat(32)}`;
    const { default: QRCode } = await import('qrcode');
    const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' });
    const { size, path } = await qrShape(url);
    expect(size).toBe(modules.size);
    const want = new Set<string>();
    modules.data.forEach((v, i) => {
      if (v) want.add(`${i % size},${Math.floor(i / size)}`);
    });
    expect(cells(path)).toEqual(want);
  });
});
