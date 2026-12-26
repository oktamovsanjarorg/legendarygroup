import type { GradeItemInput, LessonCommentItemInput } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { AttendanceMark } from '@lg/ui-tg';
import type { QueryClient } from '@tanstack/react-query';
import type { Marks, RosterStudent } from '../screens/teacher/attendance-marks.js';
import type { LessonInfo } from '../screens/teacher/lesson-header.js';
import type { QueueLabel } from './not-saved.js';

interface CachedLesson {
  lesson: LessonInfo;
  students: readonly RosterStudent[];
}

/** Dars sahifasi ochiq edi — nom va ism roʻyxati keshda bor. */
const cached = (qc: QueryClient, lessonId: string) =>
  qc.getQueryData<CachedLesson>(['attendance', lessonId]);

const nameIn = (c: CachedLesson) => (id: string) => c.students.find((s) => s.id === id)?.name ?? '';

function label(c: CachedLesson, who: string): QueueLabel {
  return { groupName: c.lesson.groupName, startsAt: c.lesson.startsAt.toISOString(), who };
}

const KINDS: readonly { kind: AttendanceMark['kind']; text: string }[] = [
  { kind: 'absent', text: t.attendance.absent },
  { kind: 'late', text: t.attendance.late },
  { kind: 'excused', text: t.attendance.excused },
];

export function marksLabel(
  qc: QueryClient,
  lessonId: string,
  marks: Marks,
): QueueLabel | undefined {
  const c = cached(qc, lessonId);
  if (!c) return undefined;
  const lines = KINDS.map(({ kind, text }) => {
    const names = c.students.filter((s) => marks[s.id]?.kind === kind).map((s) => s.name);
    return names.length > 0 ? `${text}: ${names.join(', ')}` : '';
  }).filter(Boolean);
  return label(c, lines.length > 0 ? lines.join('. ') : t.lesson.allCame);
}

export function gradesLabel(
  qc: QueryClient,
  lessonId: string,
  v: { grades: readonly GradeItemInput[]; comments: readonly LessonCommentItemInput[] },
): QueueLabel | undefined {
  const c = cached(qc, lessonId);
  if (!c) return undefined;
  const name = nameIn(c);
  return label(
    c,
    [
      ...v.grades.map((g) => `${name(g.studentId)} ${g.value}`),
      ...v.comments.map((x) => `${name(x.studentId)}: «${x.text}»`),
    ].join(', '),
  );
}
