import { describe, expect, it } from 'vitest';
import { dueToday, isoWeekday } from './weekly-day.js';

describe('T-266: haftalik hisobot kuni', () => {
  it('isoWeekday: 1 — dushanba … 7 — yakshanba', () => {
    expect(isoWeekday('2026-12-14')).toBe(1);
    expect(isoWeekday('2026-12-17')).toBe(4);
    expect(isoWeekday('2026-12-20')).toBe(7);
  });
  it('dueToday: sozlamasi yoʻq — yakshanba', () => {
    const links = [{ guardianUserId: 'a' }, { guardianUserId: 'b' }];
    const days = new Map([['a', 3]]);
    expect(dueToday(links, days, 3)).toEqual([{ guardianUserId: 'a' }]);
    expect(dueToday(links, days, 7)).toEqual([{ guardianUserId: 'b' }]);
    expect(dueToday(links, days, 1)).toEqual([]);
  });
});
