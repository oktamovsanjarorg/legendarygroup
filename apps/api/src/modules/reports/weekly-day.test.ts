import { describe, expect, it } from 'vitest';
import { isoWeekday } from './weekly-day.js';

describe('T-266/T-568: haftalik hisobot kuni', () => {
  it('isoWeekday: 1 — dushanba … 7 — yakshanba', () => {
    expect(isoWeekday('2026-12-14')).toBe(1);
    expect(isoWeekday('2026-12-17')).toBe(4);
    expect(isoWeekday('2026-12-20')).toBe(7);
  });
});
