import type { LessonAttendance, LessonDto } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import type { TeacherGroup } from '../screens/teacher/groups.js';
import { lessonNote } from '../screens/teacher/lesson-note.js';
import { type LessonMarks, lessonMarks, studentsOf, teacherLessons } from './teacher-day.js';

const D = '2026-12-26';
const lesson = (id: string, hours: string, over: Partial<LessonDto> = {}): LessonDto =>
  ({
    id,
    group: { id: 'g1', name: '9-A matematika' },
    date: D,
    startTime: hours.slice(0, 5),
    endTime: hours.slice(6),
    room: { id: 'r1', name: '1-xona' },
    teacher: { id: 'u1', name: 'Ustoz' },
    isSubstitute: false,
    status: 'scheduled',
    ...over,
  }) as LessonDto;
const GROUPS: TeacherGroup[] = [
  { id: 'g1', name: '9-A matematika', courseName: '', studentCount: 11, role: 'main' },
  { id: 'g3', name: 'Ingliz tili B1', courseName: '', studentCount: 8, role: 'assistant' },
];
const att = (records: string[], expected: number, canEdit = true): LessonAttendance =>
  ({
    lessonId: 'a',
    canEdit,
    records: records.map((status, i) => ({ studentId: `s${i}`, status })),
    expectedStudents: Array.from({ length: expected }, (_, i) => ({ id: `s${i}` })),
  }) as unknown as LessonAttendance;
const marks = (lessonId: string, over: Partial<LessonMarks> = {}): LessonMarks => ({
  lessonId,
  cancelled: false,
  expected: 11,
  marked: 0,
  came: 0,
  canEdit: true,
  ...over,
});

describe('Ustoz darslari (T-557)', () => {
  it('FR-ATT-2: kech qolgan ham keldi', () => {
    expect(lessonMarks(att(['present', 'late', 'absent', 'excused'], 5))).toMatchObject({
      came: 2,
      marked: 4,
      expected: 5,
    });
  });

  it('FR-ATT-6: internetsiz belgilangan dars belgilangan sanaladi, telefondagisi ustun', () => {
    const queued = [
      { studentId: 's0', status: 'absent' as const },
      { studentId: 's1', status: 'present' as const },
    ];
    expect(lessonMarks(att([], 2), queued)).toMatchObject({ came: 1, marked: 2 });
    expect(lessonMarks(att(['present', 'present'], 2), queued)).toMatchObject({ came: 1 });
  });

  it('FR-ATT-5: belgilanmagan, ketyapti, keyinroq; yordamchi va oʻrinbosar yoziladi', () => {
    const rows = teacherLessons(
      [
        lesson('a', '09:00-10:30'),
        lesson('b', '11:00-12:30', { group: { id: 'g3', name: 'Ingliz tili B1' } }),
        lesson('c', '15:00-16:30', { isSubstitute: true }),
      ],
      GROUPS,
      [marks('a'), marks('b')],
      new Date(`${D}T11:20:00+05:00`),
    );
    expect(rows.map((l) => [l.id, l.state, l.ongoing, lessonNote(l).join(' · ')])).toEqual([
      ['a', 'mark', false, 'Belgilanmagan · 1-xona'],
      ['b', 'now', true, 'Yordamchi · 1-xona'],
      ['c', 'later', false, 'Oʻrinbosar · 1-xona'],
    ]);
    // 11 + 8: bitta guruhning ikki darsi bir marta sanaladi.
    expect(studentsOf(rows)).toBe(19);
  });

  it('BR-30: yopilgan darsda «Belgilash» yoʻq, belgilanmagani yozib qoʻyiladi', () => {
    const [row] = teacherLessons(
      [lesson('a', '09:00-10:30')],
      GROUPS,
      [marks('a', { canEdit: false })],
      new Date('2026-12-30T10:00:00+05:00'),
    );
    expect(row).toMatchObject({ state: 'ended', missed: true });
    expect(row && lessonNote(row)).toContain('Belgilanmagan');
  });

  it('ketayotgan dars belgilangan boʻlsa ham «ketyapti» kartasida qoladi', () => {
    const [row] = teacherLessons(
      [lesson('a', '11:00-12:30')],
      GROUPS,
      [marks('a', { marked: 11, came: 10 })],
      new Date(`${D}T11:20:00+05:00`),
    );
    expect(row).toMatchObject({ state: 'marked', ongoing: true, came: 10 });
  });
});
