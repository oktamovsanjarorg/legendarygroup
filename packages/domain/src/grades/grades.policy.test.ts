import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { rescaleGrade, validateGradeKind, validateGradeValue } from './grades.policy.js';

describe('BR-33 validateGradeValue', () => {
  it('0_5 shkalada 0..5 gacha ruxsat etiladi', () => {
    expect(validateGradeValue('0_5', 0)).toBe(true);
    expect(validateGradeValue('0_5', 4)).toBe(true);
    expect(validateGradeValue('0_5', 5)).toBe(true);
    expect(validateGradeValue('0_5', 6)).toBe(false);
    expect(validateGradeValue('0_5', -1)).toBe(false);
  });

  it('0_100 shkalada 0..100 gacha ruxsat etiladi', () => {
    expect(validateGradeValue('0_100', 0)).toBe(true);
    expect(validateGradeValue('0_100', 85)).toBe(true);
    expect(validateGradeValue('0_100', 100)).toBe(true);
    expect(validateGradeValue('0_100', 101)).toBe(false);
  });
});

describe('BR-33 validateGradeKind', () => {
  it('guruhda ruxsat berilgan turlar tekshiriladi', () => {
    const kinds = ['homework', 'activity'];
    expect(validateGradeKind(kinds, 'homework')).toBe(true);
    expect(validateGradeKind(kinds, 'activity')).toBe(true);
    expect(validateGradeKind(kinds, 'exam')).toBe(false);
  });
});

describe('BR-33a rescaleGrade', () => {
  it('0_5 → 0_100: ×20, aniq', () => {
    expect([0, 1, 2, 3, 4, 5].map((v) => rescaleGrade(v, '0_5', '0_100'))).toEqual([
      0, 20, 40, 60, 80, 100,
    ]);
  });

  it('0_100 → 0_5: yaqin butun, yarim — yuqoriga', () => {
    expect(rescaleGrade(87, '0_100', '0_5')).toBe(4);
    expect(rescaleGrade(90, '0_100', '0_5')).toBe(5);
    expect(rescaleGrade(89, '0_100', '0_5')).toBe(4);
    expect(rescaleGrade(9, '0_100', '0_5')).toBe(0);
    expect(rescaleGrade(10, '0_100', '0_5')).toBe(1);
  });

  it('bir xil shkala — oʻzgarmaydi', () => {
    expect(rescaleGrade(73, '0_100', '0_100')).toBe(73);
  });

  it('property: 0_5 → 0_100 → 0_5 qaytadi; natija shkala ichida; tartib saqlanadi', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5 }), (v) => {
        expect(rescaleGrade(rescaleGrade(v, '0_5', '0_100'), '0_100', '0_5')).toBe(v);
      }),
    );
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => {
        const ra = rescaleGrade(a, '0_100', '0_5');
        const rb = rescaleGrade(b, '0_100', '0_5');
        expect(ra).toBeGreaterThanOrEqual(0);
        expect(ra).toBeLessThanOrEqual(5);
        if (a <= b) expect(ra).toBeLessThanOrEqual(rb);
      }),
    );
  });
});
