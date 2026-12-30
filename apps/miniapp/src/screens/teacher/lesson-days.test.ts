import type { GroupLessonDay } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { selectableDays } from '../../data/lesson-days.js';
import { calendarDays, dayTitle, neighbours, withOpen } from './lesson-days.js';

const lesson = (
  id: string,
  date: string,
  startTime = '14:00',
  state: GroupLessonDay['state'] = 'marked',
): GroupLessonDay => ({ id, date, startTime, endTime: '15:30', state });

const L = [
  lesson('old', '2025-12-30'),
  lesson('a', '2026-12-24', '09:00'),
  lesson('b', '2026-12-24', '16:00', 'unmarked'),
  lesson('c', '2026-12-26'),
  lesson('d', '2026-12-29'),
];
const open = (id: string) => L.find((l) => l.id === id)!;

describe('T-566 dars kunlari', () => {
  it('bekor qilingani tanlanmaydi; telefonda kutayotgan davomat — belgilangan', () => {
    const api = [...L, lesson('x', '2026-12-28', '14:00', 'cancelled')];
    const d = selectableDays({ groupId: 'g', groupName: 'Kimyo', lessons: api }, new Set(['b']));
    expect(d.lessons.map((l) => l.id)).toEqual(['old', 'a', 'b', 'c', 'd']);
    expect(d.lessons[2]?.state).toBe('marked');
  });

  it('‹ › dars boʻyicha: bir kundagi ikkala darsga ham boradi, chetida — yoʻq', () => {
    const step = (id: string) => {
      const n = neighbours(L, id);
      return [n.prev?.id, n.next?.id];
    };
    expect(step('c')).toEqual(['b', 'd']);
    expect(step('b')).toEqual(['a', 'c']);
    expect(step('old')).toEqual([undefined, 'a']);
    expect(step('d')).toEqual(['c', undefined]);
    expect(step('yoq')).toEqual([undefined, undefined]);
  });

  it('kelajakdagi ochiq dars qatorga oʻz joyida qoʻshiladi', () => {
    const future = lesson('f', '2027-01-02');
    expect(withOpen(L, future).at(-1)?.id).toBe('f');
    expect(withOpen(L, open('c'))).toBe(L);
    expect(dayTitle(withOpen(L, future), future, '2026-12-30').note).toBe('2027 · hali boʻlmagan');
  });

  it('sana ostidagi yozuv', () => {
    const note = (id: string, today: string) => dayTitle(L, open(id), today).note;
    expect(dayTitle(L, open('d'), '2026-12-30')).toEqual({
      title: 'Seshanba, 29-dekabr',
      note: 'oxirgi dars',
    });
    expect(note('d', '2026-12-29')).toBe('bugun');
    expect(note('c', '2026-12-29')).toBe('3 kun oldin');
    expect(note('c', '2026-12-27')).toBe('kecha');
    expect(note('b', '2026-12-29')).toBe('5 kun oldin · 16:00');
    expect(note('old', '2026-12-29')).toBe('2025 · 364 kun oldin');
  });

  it('kalendar: bitta darsi belgilanmagan kun ham qizil', () => {
    const days = calendarDays(L);
    expect(days.get('2026-12-24')).toEqual({
      tone: 'alert',
      label: '24-dekabr, belgilanmagan',
      count: 2,
    });
    expect(days.get('2026-12-26')).toMatchObject({ tone: 'default', count: 1 });
    expect(days.has('2026-12-25')).toBe(false);
  });
});
