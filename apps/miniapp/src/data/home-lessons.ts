import type { DayAttendance, LessonDto } from '@lg/contracts';
import type { StripDay } from '@lg/ui-tg';
import { useClock } from './deps.js';
import { type LessonCounts, markState, useDayAttendance } from './staff-attendance.js';
import { useWeekLessons } from './staff-calendar.js';
import { atTashkent, weekDates } from './time.js';

/**
 * «Bugun»dagi dars holati (T-551). `mark` — tugagan, davomati yoʻq: ish kutyapti; `ended` — tugagan,
 * davomatini bu xodim koʻrmaydi (ruxsat yoki maʼlumot yoʻq).
 */
export type HomeLessonState =
  'mark' | 'now' | 'later' | 'marked' | 'cancelled' | 'noStudents' | 'ended';

export interface HomeLesson {
  id: string;
  group: string;
  teacher: string | null;
  room: string | null;
  start: string;
  end: string;
  state: HomeLessonState;
  /** Faqat `marked`da: nechtadan nechtasi keldi. */
  came: number;
  expected: number;
}

interface LessonTime {
  date: string;
  startTime: string;
  endTime: string;
  cancelled: boolean;
}

export function lessonState(
  l: LessonTime,
  day: LessonCounts | undefined,
  now: Date,
): HomeLessonState {
  if (l.cancelled) return 'cancelled';
  const start = atTashkent(l.date, l.startTime);
  const attendance = day && markState(day, start, now);
  if (attendance === 'marked' || attendance === 'noStudents') return attendance;
  if (now < start) return 'later';
  if (now < atTashkent(l.date, l.endTime)) return 'now';
  return attendance === 'unmarked' ? 'mark' : 'ended';
}

/** Tanlangan kun darslari: jadvaldan vaqti va xonasi, davomatdan holati. */
export function homeLessons(
  week: readonly LessonDto[],
  date: string,
  attendance: readonly LessonCounts[],
  now: Date,
): HomeLesson[] {
  const byId = new Map(attendance.map((x) => [x.lessonId, x]));
  return week
    .filter((l) => l.date === date)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((l) => {
      const day = byId.get(l.id);
      return {
        id: l.id,
        group: l.group.name,
        teacher: l.teacher?.name ?? null,
        room: l.room?.name ?? null,
        start: l.startTime,
        end: l.endTime,
        state: lessonState({ ...l, cancelled: l.status === 'cancelled' }, day, now),
        came: day?.came ?? 0,
        expected: day?.expected ?? 0,
      };
    });
}

/** Hafta qatori: har kunda nechta dars (bekor qilinganlari sanalmaydi). */
export const homeWeek = (date: string, week: readonly LessonDto[]): StripDay[] =>
  weekDates(date).map((d) => {
    const count = week.filter((l) => l.date === d && l.status !== 'cancelled').length;
    return { date: d, day: Number(d.slice(8)), busy: count > 0, count };
  });

export interface HomeDay {
  days: StripDay[];
  /** `undefined` — hali yuklanmoqda (yoki `failed`). */
  lessons: HomeLesson[] | undefined;
  failed: boolean;
  /** Darslar davomat holati bilan koʻrinib turibdi (yoki hozir keladi) — boshqa joyda takrorlanmaydi. */
  complete: boolean;
  retry: () => void;
}

const lessonsOf = (day: DayAttendance | undefined, date: string) =>
  day?.date === date ? day.lessons : undefined;

/** Joriy hafta va tanlangan kun. Jadvalni koʻrish ruxsati boʻlmasa — `null`. */
export function useHomeDay(date: string, can: (permission: string) => boolean): HomeDay | null {
  const clock = useClock();
  const visible = can('group.view');
  const { data: week, isError, refetch } = useWeekLessons(clock.today(), visible);
  const day = useDayAttendance(date, visible && can('attendance.edit_past'));
  if (!visible) return null;
  // Kun almashganda oldingi kunning davomati turadi — uni yangi kunga yozib boʻlmaydi.
  const marks = lessonsOf(day.data, date);
  const waiting = day.isFetching && !marks;
  const now = new Date(clock.nowMs());
  return {
    days: homeWeek(clock.today(), week ?? []),
    lessons: week && !waiting ? homeLessons(week, date, marks ?? [], now) : undefined,
    failed: isError && !week,
    complete: week ? waiting || Boolean(marks) : !isError,
    retry: () => void refetch(),
  };
}
