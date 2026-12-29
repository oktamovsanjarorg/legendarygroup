import type { AttendanceItemInput, AttendanceRecord, LessonAttendance } from '@lg/contracts';
import { absenceMessages, formatAbsenceReasons } from '@lg/i18n';
import type { AttendanceMark } from '@lg/ui-tg';
import type { Marks, RosterStudent } from '../screens/teacher/attendance-marks.js';

/** Ota-onaga xabar ketguncha tuzatish oynasi (BR-31). */
export const QUIET_MS = 3 * 60_000;

type Expected = LessonAttendance['expectedStudents'][number];

const excusedNote = (s: Expected): string | undefined => {
  if (!s.advanceAbsenceReason) return undefined;
  const text =
    s.advanceAbsenceSource === 'freeze' ? absenceMessages.frozen : absenceMessages.advance;
  return text.replace('{reason}', () => s.advanceAbsenceReason ?? '');
};

export function roster(a: LessonAttendance): RosterStudent[] {
  const records = new Map(a.records.map((r) => [r.studentId, r]));
  return a.expectedStudents.map((s) => ({
    id: s.id,
    name: s.fullName,
    preExcused: Boolean(s.advanceAbsenceReason),
    excusedNote: excusedNote(s),
    absentNote: formatAbsenceReasons(records.get(s.id)?.absenceReasons),
    parentOnBot: s.parentOnBot,
  }));
}

const toMark = (r: AttendanceRecord): AttendanceMark =>
  r.status === 'late' ? { kind: 'late', minutes: r.lateMinutes ?? 1 } : { kind: r.status };

/** Saqlangan davomat (yo'q bo'lsa — `undefined`: ekran boshlang'ich belgilarni qo'yadi). */
export function savedMarks(a: LessonAttendance): Marks | undefined {
  if (a.records.length === 0) return undefined;
  return Object.fromEntries(a.records.map((r) => [r.studentId, toMark(r)]));
}

/** Internetsiz saqlangan (hali yuborilmagan) belgilar serverdagidan ustun (FR-ATT-6). */
export const queuedMarks = (items: readonly AttendanceItemInput[]): Marks =>
  Object.fromEntries(
    items.map((i) => [
      i.studentId,
      i.status === 'late' ? { kind: 'late', minutes: i.lateMinutes ?? 1 } : { kind: i.status },
    ]),
  );

export const toItems = (marks: Marks): AttendanceItemInput[] =>
  Object.entries(marks).map(([studentId, m]) =>
    m.kind === 'late'
      ? { studentId, status: 'late', lateMinutes: m.minutes }
      : { studentId, status: m.kind },
  );
