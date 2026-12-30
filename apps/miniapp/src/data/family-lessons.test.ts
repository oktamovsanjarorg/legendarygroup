import type { LessonDto } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import {
  currentLesson,
  familyLessons,
  firstName,
  groupTeachers,
  inDaysText,
} from './family-lessons.js';

const lesson = (id: string, date: string, over: Partial<LessonDto> = {}) =>
  ({
    id,
    date,
    startTime: '09:00',
    endTime: '10:30',
    status: 'scheduled',
    group: { id: 'g1', name: '9-A' },
    teacher: { id: 'u1', name: 'Karimova Nodira' },
    room: null,
    isSubstitute: false,
    ...over,
  }) as LessonDto;
const at = (time: string) => new Date(`2026-12-26T${time}:00+05:00`);
const LESSONS = [lesson('a', '2026-12-26'), lesson('b', '2026-12-29')];

describe('T-564: oʻquvchi va ota-ona koʻradigan darslar', () => {
  it.each([
    ['08:59', 'ahead', 'a'],
    ['09:00', 'now', 'a'],
    ['10:29', 'now', 'a'],
    ['10:30', 'past', 'b'],
  ])('%s da bugungi dars — %s, koʻk kartada — %s', (time, phase, card) => {
    const list = familyLessons(LESSONS, [], at(time));
    expect(list[0]?.phase).toBe(phase);
    expect(currentLesson(list)?.id).toBe(card);
  });

  it('davomat belgisi oʻz darsiga tushadi; belgilanmagani — null', () => {
    const mark = { lessonId: 'a', status: 'late', lateMinutes: 5 } as never;
    const list = familyLessons(LESSONS, [mark], at('12:00'));
    expect(list.map((l) => l.mark?.status ?? null)).toEqual(['late', null]);
  });

  it('necha kundan keyin: bugun, ertaga, 3 kundan keyin (yil almashsa ham)', () => {
    expect(inDaysText('2026-12-26', '2026-12-26')).toBe('bugun');
    expect(inDaysText('2027-01-01', '2026-12-31')).toBe('ertaga');
    expect(inDaysText('2026-12-29', '2026-12-26')).toBe('3 kundan keyin');
  });

  it('guruh ustozi: oʻrinbosar oʻtgan dars hisobga olinmaydi', () => {
    const sub = lesson('c', '2026-12-31', {
      isSubstitute: true,
      teacher: { id: 'u2', name: 'Boshqa Ustoz' },
    });
    expect(groupTeachers([...LESSONS, sub])).toEqual({ g1: 'Karimova Nodira' });
  });

  it('salomda ism, familiya emas', () => {
    expect(firstName('Tursunov Sardor')).toBe('Sardor');
    expect(firstName('Sardor')).toBe('Sardor');
  });
});
