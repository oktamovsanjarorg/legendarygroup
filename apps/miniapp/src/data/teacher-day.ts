import type { AttendanceItemInput, LessonAttendance, LessonDto } from '@lg/contracts';
import type { StripDay } from '@lg/ui-tg';
import { useQuery } from '@tanstack/react-query';
import type { TeacherGroup } from '../screens/teacher/groups.js';
import { useMe } from '../session/session.js';
import { attendanceQueue } from './attendance-queue.js';
import { useApi, useClock } from './deps.js';
import { type HomeLesson, homeLessons, homeWeek } from './home-lessons.js';
import { useWeekLessons } from './staff-calendar.js';
import type { LessonCounts } from './staff-attendance.js';
import { useTeacherGroups } from './teacher.js';
import { activeLessons } from './teacher-map.js';
import { addDays, atTashkent } from './time.js';

/** Ustozning bitta darsi: vaqti, xonasi, davomat holati va shu guruhdagi oʻrni (T-557). */
export interface TeacherLesson extends HomeLesson {
  date: string;
  groupId: string;
  /** Yuklanmaguncha — `null`. */
  role: 'main' | 'assistant' | 'substitute' | null;
  students: number | null;
  /** Dars hozir ketyapti (davomati belgilangan boʻlsa ham). */
  ongoing: boolean;
  /** Davomat olinmagan, lekin ustoz endi belgilay olmaydi (BR-30). */
  missed: boolean;
}

export interface LessonMarks extends LessonCounts {
  canEdit: boolean;
}

/**
 * Dars davomatining sonlari; telefonda yuborilishini kutayotgan belgilar ham hisobga olinadi —
 * internetsiz belgilangan dars roʻyxatda «Belgilanmagan» boʻlib qolmaydi (FR-ATT-6).
 */
export function lessonMarks(
  att: LessonAttendance,
  queued: readonly AttendanceItemInput[] = [],
): LessonMarks {
  const status = new Map<string, string>(att.records.map((r) => [r.studentId, r.status]));
  for (const i of queued) status.set(i.studentId, i.status);
  return {
    lessonId: att.lessonId,
    cancelled: false,
    expected: att.expectedStudents.length,
    marked: status.size,
    // Kech qolgan ham keldi (FR-ATT-2).
    came: [...status.values()].filter((s) => s === 'present' || s === 'late').length,
    canEdit: att.canEdit,
  };
}

const queuedItems = (lessonId: string) =>
  attendanceQueue.queued().find((q) => q.lessonId === lessonId)?.body.items;

/** Boshlangan darslar davomati: har dars — bitta soʻrov (kunda bir nechta dars, xolos). */
function useLessonMarks(lessons: readonly LessonDto[]) {
  const api = useApi();
  const now = useClock().nowMs();
  const ids = lessons
    .filter((l) => atTashkent(l.date, l.startTime).getTime() <= now)
    .map((l) => l.id);
  const query = useQuery({
    queryKey: ['teacher', 'marks', ...ids],
    enabled: ids.length > 0,
    refetchOnMount: 'always',
    queryFn: () =>
      Promise.all(ids.map((id) => api.request<LessonAttendance>(`/attendance/lessons/${id}`))),
    select: (list) => list.map((a) => lessonMarks(a, queuedItems(a.lessonId))),
  });
  return { isLoading: query.isLoading, data: ids.length > 0 ? query.data : [] };
}

const roleOf = (l: LessonDto, group: TeacherGroup | undefined): TeacherLesson['role'] =>
  l.isSubstitute ? 'substitute' : (group?.role ?? null);

export function teacherLessons(
  lessons: readonly LessonDto[],
  groups: readonly TeacherGroup[],
  marks: readonly LessonMarks[],
  now: Date,
): TeacherLesson[] {
  return [...new Set(lessons.map((l) => l.date))].flatMap((date) =>
    homeLessons(lessons, date, marks, now).flatMap((h) => {
      const l = lessons.find((x) => x.id === h.id);
      if (!l) return [];
      const group = groups.find((g) => g.id === l.group.id);
      const canEdit = marks.find((m) => m.lessonId === h.id)?.canEdit ?? true;
      const missed = h.state === 'mark' && !canEdit;
      return {
        ...h,
        state: missed ? ('ended' as const) : h.state,
        date,
        groupId: l.group.id,
        role: roleOf(l, group),
        students: group?.studentCount ?? null,
        ongoing: atTashkent(date, h.start) <= now && now < atTashkent(date, h.end),
        missed,
      };
    }),
  );
}

export interface TeacherDay {
  days: StripDay[];
  /** `undefined` — yuklanmoqda (yoki `failed`). */
  lessons: TeacherLesson[] | undefined;
  /** Belgilanmagan darslar soni; `undefined` — nomaʼlum (yuklanmoqda, internetsiz, xato). */
  waiting: number | undefined;
  failed: boolean;
  retry: () => void;
}

/** Joriy hafta qatori va tanlangan kun darslari. Bekor qilingan dars yoʻq — ustozga ish emas. */
export function useTeacherDay(date: string): TeacherDay {
  const clock = useClock();
  const week = useWeekLessons(clock.today());
  const groups = useTeacherGroups(useMe().id).data ?? [];
  const active = activeLessons(week.data ?? []);
  const day = active.filter((l) => l.date === date);
  const marks = useLessonMarks(day);
  const lessons =
    week.data && !marks.isLoading
      ? teacherLessons(day, groups, marks.data ?? [], new Date(clock.nowMs()))
      : undefined;
  return {
    days: homeWeek(clock.today(), active),
    lessons,
    waiting: marks.data && lessons?.filter((l) => l.state === 'mark').length,
    failed: week.isError && !week.data,
    retry: () => void week.refetch(),
  };
}

/** BR-30: ustoz davomatni dars kunidan keyin 3 kun tuzata oladi; aniq javob — serverdan (`canEdit`). */
const OLD_DAYS = 3;

/** Oldingi kunlardan belgilanmay qolgan, hali ochiq darslar. */
export function useOldLessons(enabled = true): TeacherLesson[] {
  const api = useApi();
  const clock = useClock();
  const today = clock.today();
  const lessons = useQuery({
    queryKey: ['teacher', 'old-lessons', today],
    enabled,
    queryFn: () =>
      api.request<LessonDto[]>(
        `/lessons?from=${addDays(today, -OLD_DAYS)}&to=${addDays(today, -1)}`,
      ),
  });
  const active = activeLessons(lessons.data ?? []);
  const marks = useLessonMarks(active);
  const groups = useTeacherGroups(useMe().id).data ?? [];
  if (!marks.data) return [];
  return teacherLessons(active, groups, marks.data, new Date(clock.nowMs())).filter(
    (l) => l.state === 'mark',
  );
}

/** Bugungi darslar guruhlaridagi oʻquvchilar; bitta guruh ikki marta kelsa — bir marta. */
export function studentsOf(lessons: readonly TeacherLesson[]): number {
  const byGroup = new Map(lessons.map((l) => [l.groupId, l.students ?? 0]));
  return [...byGroup.values()].reduce((a, b) => a + b, 0);
}
