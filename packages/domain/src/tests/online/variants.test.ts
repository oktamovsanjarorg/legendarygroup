import { describe, expect, it } from 'vitest';
import { variantOrder } from './variants.js';

const shift = (key: string, by: number) =>
  [...key].map((c) => 'abcd'[('abcd'.indexOf(c) + by) % 4] ?? 'a');
const KEY = 'abcdabdcabcdaacdbbcdabcdabdcab';

describe('T-586 variantlar: savollar tartibi', () => {
  it('bitta kalit — variant yoʻq', () => {
    expect(variantOrder([])).toBe('one');
    expect(variantOrder([[...KEY], [...KEY]])).toBe('one');
  });

  it('har savolning kaliti hamma variantda har xil — faqat javoblar joyi almashgan', () => {
    expect(variantOrder([0, 1, 2, 3].map((n) => shift(KEY, n)))).toBe('same');
    expect(variantOrder([0, 1].map((n) => shift(KEY, n)))).toBe('same');
    // Skanerda bitta savol istisno: ikki variantda bir xil harf
    const [a = [], b = [], c = []] = [0, 1, 2].map((n) => shift(KEY, n));
    expect(variantOrder([a, b, c.map((x, i) => (i === 7 ? (a[7] ?? 'a') : x))])).toBe('same');
  });

  it('kalitlar tasodifan mos tushsa yoki savol kam boʻlsa — aniqlab boʻlmadi', () => {
    expect(variantOrder([[...KEY], [...KEY].reverse()])).toBe('unknown');
    expect(variantOrder([[...'abc'], [...'bcd']])).toBe('unknown');
  });
});
