import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { AttendanceRow } from './guardian-map.js';
import { activeLessons } from './teacher-map.js';
import { atTashkent } from './time.js';

/** Oʻquvchi va ota-ona koʻradigan bitta dars: vaqti, joyi va davomat belgisi (T-564). */
export interface FamilyLesson {
  id: string;
  date: string;
  start: string;
  end: string;
  group: string;
  /** Oʻrinbosar boʻlsa ham — darsni oʻtadigan ustoz. */
  teacher: string | null;
  room: string | null;
  phase: 'past' | 'now' | 'ahead';
  /** Davomat; hali belgilanmagan — `null`. */
  mark: Pick<AttendanceRow, 'status' | 'lateMinutes'> | null;
}

/** Bekor qilinmagan darslar, vaqti boʻyicha. */
export function familyLessons(
  lessons: readonly LessonDto[],
  attendance: readonly AttendanceRow[],
  now: Date,
): FamilyLesson[] {
  const marks = new Map(attendance.map((a) => [a.lessonId, a]));
  return activeLessons(lessons).map((l) => {
    const ended = atTashkent(l.date, l.endTime) <= now;
    const started = atTashkent(l.date, l.startTime) <= now;
    return {
      id: l.id,
      date: l.date,
      start: l.startTime,
      end: l.endTime,
      group: l.group.name,
      teacher: l.teacher?.name ?? null,
      room: l.room?.name ?? null,
      phase: ended ? 'past' : started ? 'now' : 'ahead',
      mark: marks.get(l.id) ?? null,
    };
  });
}

/** Koʻk kartadagi dars: ketayotgani, boʻlmasa — keyingisi. */
export const currentLesson = (lessons: readonly FamilyLesson[]): FamilyLesson | undefined =>
  lessons.find((l) => l.phase === 'now') ?? lessons.find((l) => l.phase === 'ahead');

const DAY_MS = 86_400_000;
const l = t.familyLessons;

/** «bugun», «ertaga», «3 kundan keyin». */
export function inDaysText(date: string, today: string): string {
  const n = Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);
  if (n <= 0) return l.today;
  return n === 1 ? l.tomorrow : l.inDays.replace('{n}', String(n));
}

/** Oʻquvchining guruhi → ustozi; oʻrinbosar oʻtgan dars hisobga olinmaydi. */
export const groupTeachers = (lessons: readonly LessonDto[]): Record<string, string> =>
  Object.fromEntries(
    lessons.flatMap((x) => (x.teacher && !x.isSubstitute ? [[x.group.id, x.teacher.name]] : [])),
  );

/** «Karimova Nodira» → «Nodira»: ismlar familiyadan boshlanadi. */
export const firstName = (fullName: string): string => fullName.trim().split(/\s+/)[1] ?? fullName;
