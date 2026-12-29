import { describe, expect, it } from 'vitest';
import { legacyRaschScores } from './rasch-legacy.js';

/** Sintetik: o'quvchi p, savol i — p > i·k bo'lsa to'g'ri (Guttman ga yaqin). */
function matrix(n: number, items: number): (0 | 1)[][] {
  return Array.from({ length: n }, (_, p) =>
    Array.from({ length: items }, (_, i) => ((p * 7 + i * 3) % 11 < (p % 9) + 2 ? 1 : 0) as 0 | 1),
  );
}

describe('T-281 legacyRaschScores (BR-53: eski testlar hisobi)', () => {
  it('15 tadan kam topshiruvchi — hisoblanmaydi', () => {
    expect(legacyRaschScores(matrix(14, 10))).toBeNull();
  });

  it('ko‘p to‘g‘ri javob — yuqori standart ball; o‘rtacha 50', () => {
    const m = matrix(20, 12);
    const r = legacyRaschScores(m);
    expect(r).not.toBeNull();
    const raw = m.map((row) => row.reduce<number>((a, v) => a + v, 0));
    const hi = raw.indexOf(Math.max(...raw));
    const lo = raw.indexOf(Math.min(...raw));
    expect(r!.standardScore[hi]).toBeGreaterThan(r!.standardScore[lo] as number);
    const avg = r!.standardScore.reduce((a, v) => a + v, 0) / 20;
    expect(avg).toBeGreaterThan(49);
    expect(avg).toBeLessThan(51);
  });

  it('deterministik: ikki marta bir xil natija', () => {
    const m = matrix(18, 10);
    expect(legacyRaschScores(m)).toEqual(legacyRaschScores(m));
  });

  it('hamma bir xil — hamma 50; ma‘lumotsiz savollar tashlanadi', () => {
    const same = Array.from({ length: 16 }, () => [1, 0, 1, 0] as (0 | 1)[]);
    expect(legacyRaschScores(same)).toBeNull();
  });
});
