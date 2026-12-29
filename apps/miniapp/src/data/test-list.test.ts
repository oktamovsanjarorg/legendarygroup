import type { TeacherTestItem } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { TEST_ITEMS } from '../screens/teacher/tests-mock.js';
import { groupsOf, testSections, testTones } from './test-list.js';

const [base] = TEST_ITEMS;
const item = (over: Partial<TeacherTestItem>): TeacherTestItem => {
  if (!base) throw new Error('namuna yoʻq');
  return { ...base, ...over };
};
const ids = (list: readonly TeacherTestItem[]) => list.map((x) => x.id);

describe('T-555 «Testlar» boʻlimlari', () => {
  it('ballsiz qogʻoz test — «Ball kiritilmagan»; balli bor-u yuborilmagani va onlayn qoralama — «Yuborilmagan»', () => {
    const s = testSections([
      item({ id: 'paper', mode: 'offline', state: 'draft', submitted: 0 }),
      item({ id: 'scored', mode: 'offline', state: 'draft', submitted: 3 }),
      item({ id: 'online', mode: 'online', state: 'draft', submitted: 0 }),
      item({ id: 'later', state: 'scheduled' }),
      item({ id: 'done', state: 'closed' }),
    ]);
    expect(ids(s.noScores)).toEqual(['paper']);
    expect(ids(s.unsent)).toEqual(['scored', 'online']);
    expect(ids(s.scheduled)).toEqual(['later']);
    expect(ids(s.finished)).toEqual(['done']);
  });

  it('ochiq testlar: eng oldin tugaydigani birinchi, muddatsizi oxirida', () => {
    const open = (id: string, closesAt: string | null) => item({ id, state: 'open', closesAt });
    const s = testSections([
      open('none', null),
      open('late', '2026-12-28T15:00:00Z'),
      open('soon', '2026-12-26T15:00:00Z'),
    ]);
    expect(ids(s.running)).toEqual(['soon', 'late', 'none']);
  });

  it('har guruh oʻz rangida, guruhsiz test kulrang', () => {
    const tone = testTones(TEST_ITEMS);
    const colors = groupsOf(TEST_ITEMS).map((g) => tone(item({ groups: [g] })));
    expect(new Set(colors).size).toBe(3);
    expect(tone(item({ groups: [] }))).toBe('slate');
  });
});
