import { describe, expect, it } from 'vitest';
import { formatMonthList } from './month-list.js';

describe('formatMonthList (T-530)', () => {
  it('bitta, ikki va uch oy — tartib bilan', () => {
    expect(formatMonthList([], '2026-12')).toBe('');
    expect(formatMonthList(['2026-12'], '2026-12')).toBe('dekabr');
    expect(formatMonthList(['2026-12', '2026-11'], '2026-12')).toBe('noyabr va dekabr');
    expect(formatMonthList(['2026-10', '2026-11', '2026-12'], '2026-12')).toBe(
      'oktabr, noyabr va dekabr',
    );
  });
  it('yil almashsa ham tushunarli; bir yildan eski oy — yili bilan', () => {
    expect(formatMonthList(['2026-12', '2027-01'], '2027-01')).toBe('dekabr va yanvar');
    expect(formatMonthList(['2026-01', '2027-01'], '2027-01')).toBe('yanvar, 2026 va yanvar');
  });
});
