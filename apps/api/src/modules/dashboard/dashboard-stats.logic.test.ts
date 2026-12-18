import { describe, expect, it } from 'vitest';
import { mondayOf, statsWindow } from './dashboard-stats.logic.js';

describe('statsWindow (R-02b)', () => {
  it('6 oy va 5 hafta, eskidan yangiga; oʻtgan oyning shu kuni', () => {
    const w = statsWindow('2026-12-18'); // juma
    expect(w.months).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect([w.prevFrom, w.prevTo]).toEqual(['2026-11-01', '2026-11-18']);
    expect(w.weeks).toEqual(['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']);
  });

  it('yil chegarasi va qisqa oy: 31-mart → fevralning oxirgi kuni', () => {
    const w = statsWindow('2027-03-31');
    expect(w.months[0]).toBe('2026-10');
    expect([w.prevFrom, w.prevTo]).toEqual(['2027-02-01', '2027-02-28']);
    expect(statsWindow('2027-01-05').prevFrom).toBe('2026-12-01');
  });

  it('dushanba — haftaning boshi; yakshanba oldingi dushanbaga tegishli', () => {
    expect(mondayOf('2026-12-14')).toBe('2026-12-14');
    expect(mondayOf('2026-12-20')).toBe('2026-12-14');
    expect(mondayOf('2026-12-21')).toBe('2026-12-21');
  });
});
