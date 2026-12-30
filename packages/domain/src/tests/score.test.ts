import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { percentOf } from './online/grade.js';
import { exactMaxScore, exactScore, isExactScore, scoreColumns, scorePercent } from './score.js';

const dtm = [
  { from: 1, to: 30, pointsMilli: '3100' },
  { from: 31, to: 60, pointsMilli: '2100' },
  { from: 61, to: 90, pointsMilli: '1100' },
];

describe('BR-41: aniq test bali', () => {
  it('90 savollik DTM maksimumi — 189; 12 savol × 3,1 — 37,2 (38 emas)', () => {
    expect(exactMaxScore({ maxScore: 189, mode: 'online', onlineSections: dtm })).toBe(189);
    const short = [{ from: 1, to: 12, pointsMilli: '3100' }];
    expect(exactMaxScore({ maxScore: 38, mode: 'online', onlineSections: short })).toBe(37.2);
  });

  it('oddiy (qogʻoz) test — saqlangan butun qiymatlar', () => {
    expect(exactMaxScore({ maxScore: 40, mode: 'offline', onlineSections: [] })).toBe(40);
    expect(exactScore(31, null)).toBe(31);
  });

  it('kasr saqlanadi; qoʻlda boshqa ball yozilgan boʻlsa — yangi ball', () => {
    expect(exactScore(15, 15500n)).toBe(15.5);
    expect(exactScore(20, 15500n)).toBe(20);
  });

  it('BR-41: ball bazaga yozilib qaytganda aynan oʻzi chiqadi', () => {
    expect(scoreColumns(56.5)).toEqual({ score: 56, scoreMilli: 56500n });
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 999_999 }), (milli) => {
        const { score, scoreMilli } = scoreColumns(milli / 1000);
        expect(exactScore(score, scoreMilli)).toBe(milli / 1000);
        expect(isExactScore(milli / 1000)).toBe(true);
      }),
    );
    expect(isExactScore(56.12345)).toBe(false);
    expect(isExactScore(Number.NaN)).toBe(false);
  });

  it('BR-41: foiz oʻquvchi natijasidagi foiz bilan aynan bir xil', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 620_000 }),
        fc.integer({ min: 0, max: 1000 }),
        (m, k) => {
          const raw = Math.floor((m * k) / 1000);
          expect(scorePercent(raw / 1000, m / 1000)).toBe(percentOf(BigInt(raw), BigInt(m)));
        },
      ),
    );
  });
});
