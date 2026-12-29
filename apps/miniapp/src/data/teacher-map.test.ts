import type { GroupListItem } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { teacherGroups } from './teacher-map.js';
import { weekDates } from './time.js';

const group = {
  id: 'g1',
  name: 'IELTS B2',
  course: { id: 'c1', name: 'Ingliz tili' },
  mainTeacher: { id: 'u1', fullName: 'Ustoz' },
} as GroupListItem;

describe('ustoz mapper’lari (T-114)', () => {
  it('guruh roli: asosiy ustoz yoki yordamchi; son yo‘q — 0', () => {
    expect(teacherGroups([group], {}, 'u1')[0]).toMatchObject({ role: 'main', studentCount: 0 });
    expect(teacherGroups([group], { g1: 7 }, 'u2')[0]).toMatchObject({
      role: 'assistant',
      studentCount: 7,
    });
  });

  it('hafta dushanbadan (yakshanba — oldingi hafta)', () => {
    expect(weekDates('2026-11-15')).toEqual([
      '2026-11-09',
      '2026-11-10',
      '2026-11-11',
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
      '2026-11-15',
    ]);
    expect(weekDates('2026-11-16')[0]).toBe('2026-11-16');
  });
});
