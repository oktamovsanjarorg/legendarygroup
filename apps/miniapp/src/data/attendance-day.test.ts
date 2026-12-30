import type { DayAttendance, LessonDto, UnmarkedLessonItem } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { dayLessons, daySummary, pickDays, shortPerson, sortAbsentees } from './attendance-day.js';

const lesson = (lessonId: string, startTime: string, endTime: string, over: object = {}) => ({
  lessonId,
  groupId: 'g',
  groupName: lessonId,
  teacherName: 'Karimova Nodira',
  startTime,
  endTime,
  cancelled: false,
  expected: 10,
  marked: 0,
  came: 0,
  ...over,
});
const day: DayAttendance = {
  date: '2026-12-26',
  absentees: [],
  lessons: [
    lesson('keyin', '16:00', '17:30'),
    lesson('tugagan', '09:00', '10:30'),
    lesson('hozir', '11:00', '12:30'),
    lesson('olingan', '08:00', '09:00', { marked: 10, came: 9 }),
    lesson('bekor', '10:00', '11:00', { cancelled: true }),
    lesson('bosh', '10:00', '11:00', { expected: 0 }),
  ],
};
const NOW = new Date('2026-12-26T11:24:00+05:00');

describe('MS-13 kun davomati (T-567, FR-ATT-5)', () => {
  it('darslar vaqt tartibida, holati bilan', () => {
    expect(dayLessons(day, NOW).map((l) => [l.id, l.state])).toEqual([
      ['olingan', 'marked'],
      ['tugagan', 'mark'],
      ['bekor', 'cancelled'],
      ['bosh', 'noStudents'],
      ['hozir', 'now'],
      ['keyin', 'later'],
    ]);
  });

  it('sanoq: bekor qilingan va oʻquvchisiz dars kirmaydi', () => {
    expect(daySummary(dayLessons(day, NOW))).toEqual({ total: 4, taken: 1, ended: 1 });
    expect(daySummary([])).toEqual({ total: 0, taken: 0, ended: 0 });
  });

  it('avval kelmagan, keyin sababli, oxirida kechikkan', () => {
    const one = (studentId: string, status: 'absent' | 'late' | 'excused') => ({
      lessonId: 'l',
      studentId,
      studentName: studentId,
      groupName: 'g',
      status,
      lateMinutes: null,
    });
    const list = [one('1', 'late'), one('2', 'absent'), one('3', 'excused'), one('4', 'absent')];
    expect(sortAbsentees(list).map((a) => a.studentId)).toEqual(['2', '4', '3', '1']);
  });

  it('ustoz ismi qisqa', () => {
    expect(shortPerson('Karimova Nodira Aliyevna')).toBe('Karimova N.');
    expect(shortPerson('Oʻktamov Oʻtkir')).toBe('Oʻktamov O.');
    expect(shortPerson(' Nodira ')).toBe('Nodira');
  });

  it('kalendar: bugungacha dars bor kunlar, belgilanmagani qizil; bugun har doim bor', () => {
    const l = (date: string, status = 'scheduled') => ({ date, status }) as LessonDto;
    const lessons = [l('2026-12-22'), l('2026-12-24'), l('2026-12-25', 'cancelled')];
    const old = [{ date: '2026-12-24' } as UnmarkedLessonItem];
    const days = pickDays([...lessons, l('2026-12-28')], old, '2026-12-26', (d) => d);
    expect([...days].map(([d, x]) => [d, x.tone])).toEqual([
      ['2026-12-22', 'default'],
      ['2026-12-24', 'alert'],
      ['2026-12-26', 'default'],
    ]);
  });
});
