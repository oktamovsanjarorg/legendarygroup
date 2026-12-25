import { describe, expect, it } from 'vitest';
import { addDaysYmd, addMonthsClamped, monthEndYmd } from './coverage.js';

describe('oy sanalari (T-195, BR-40)', () => {
  it('31-yanvardan: fevral oxiriga qisqaradi, mart yana 31', () => {
    expect(addMonthsClamped('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonthsClamped('2027-01-31', 2)).toBe('2027-03-31');
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonthsClamped('2027-01-01', -1)).toBe('2026-12-01');
  });

  it('oy oxiri va kun qoʻshish — yil chegarasidan ham', () => {
    expect(monthEndYmd('2026-12')).toBe('2026-12-31');
    expect(monthEndYmd('2028-02')).toBe('2028-02-29');
    expect(addDaysYmd('2026-12-31', 1)).toBe('2027-01-01');
  });
});
