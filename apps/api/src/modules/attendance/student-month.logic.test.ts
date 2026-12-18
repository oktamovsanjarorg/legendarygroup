import type { LessonDto } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { buildStudentMonth, type Mark } from './student-month.logic.js';

const lesson = (id: string, date: string, start = '14:00', over: Partial<LessonDto> = {}) =>
  ({
    id,
    date,
    startTime: `${start}:00`,
    endTime: `${String(Number(start.slice(0, 2)) + 1).padStart(2, '0')}:30:00`,
    group: { id: 'g', name: 'IELTS 7.0' },
    room: { id: 'r', name: '101-xona' },
    teacher: null,
    status: 'scheduled',
    ...over,
  }) as LessonDto;
const mark = (status: Mark['status']): Mark => ({
  status,
  markedAt: new Date('2026-12-16T10:02:00Z'),
});
const base = { studentId: 's', month: '2026-12', today: '2026-12-18', nowHm: '13:00' };

describe('buildStudentMonth (R-02a)', () => {
  it('tasma: sana tartibida, bekor qilingan darssiz; «held darsdan attended»', () => {
    const r = buildStudentMonth({
      ...base,
      lessons: [
        lesson('l4', '2026-12-20'),
        lesson('l1', '2026-12-02'),
        lesson('l2', '2026-12-04'),
        lesson('lx', '2026-12-06', '14:00', { status: 'cancelled' }),
        lesson('l3', '2026-12-09'),
        lesson('l5', '2026-12-11'),
        lesson('n1', '2027-01-02'),
      ],
      marks: new Map([
        ['l1', mark('present')],
        ['l2', mark('late')],
        ['l3', mark('absent')],
        ['l5', mark('excused')],
      ]),
    });
    expect(r.lessons.map((l) => l.light)).toEqual([
      'present',
      'late',
      'absent',
      'excused',
      'pending',
    ]);
    expect(r.lessons[0]).toMatchObject({ lessonId: 'l1', startTime: '14:00' });
    expect([r.held, r.attended]).toEqual([4, 2]);
  });

  it('hozirgi dars: ketayotgani keyingisidan ustun; belgilangan boʻlsa holati bilan', () => {
    const lessons = [lesson('a', '2026-12-18', '09:00'), lesson('b', '2026-12-18', '14:00')];
    const at = (nowHm: string) =>
      buildStudentMonth({ ...base, nowHm, lessons, marks: new Map([['b', mark('absent')]]) })
        .current;
    expect(at('08:00')).toMatchObject({ lessonId: 'a', phase: 'before', status: null });
    expect(at('09:30')).toMatchObject({ lessonId: 'a', phase: 'during' });
    expect(at('12:00')).toMatchObject({ lessonId: 'b', phase: 'before' });
    expect(at('14:10')).toMatchObject({
      lessonId: 'b',
      phase: 'during',
      status: 'absent',
      markedAt: '2026-12-16T10:02:00.000Z',
      groupName: 'IELTS 7.0',
      roomName: '101-xona',
      teacherName: null,
    });
    expect(at('20:00')).toMatchObject({ lessonId: 'b', phase: 'after' });
  });

  it('bugun dars yoʻq — eng yaqin kelgusi dars (keyingi oyda boʻlsa ham); yoʻq boʻlsa null', () => {
    const next = buildStudentMonth({
      ...base,
      today: '2026-12-30',
      lessons: [lesson('old', '2026-12-28'), lesson('n1', '2027-01-02')],
      marks: new Map(),
    });
    expect(next.current).toMatchObject({ lessonId: 'n1', date: '2027-01-02', phase: 'before' });
    expect(next.lessons.map((l) => l.lessonId)).toEqual(['old']);
    const empty = buildStudentMonth({ ...base, lessons: [], marks: new Map() });
    expect(empty).toMatchObject({ lessons: [], held: 0, attended: 0, current: null });
    // Oʻtgan oy soʻralsa — hozirgi dars yoʻq.
    const lessons = [lesson('t', '2026-12-18')];
    const past = buildStudentMonth({ ...base, month: '2026-11', lessons, marks: new Map() });
    expect(past.current).toBeNull();
  });
});
