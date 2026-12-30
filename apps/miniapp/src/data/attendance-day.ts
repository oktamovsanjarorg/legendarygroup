import type { DayAbsentee, DayAttendance, LessonDto, UnmarkedLessonItem } from '@lg/contracts';
import type { PickDay, StripDay } from '@lg/ui-tg';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi, useClock } from './deps.js';
import { type HomeLesson, homeWeek, lessonState } from './home-lessons.js';
import { useDayAttendance } from './staff-attendance.js';
import { useWeekLessons } from './staff-calendar.js';
import { ORG_KEY } from './staff-org.js';
import { addDays } from './time.js';

/** «Karimova Nodira» → «Karimova N.»: qatorda ustoz va oʻquvchilar soni yonma-yon sigʻadi. */
export function shortPerson(name: string): string {
  const [last = '', first] = name.trim().split(/\s+/);
  return first ? `${last} ${[...first][0] ?? ''}.` : last;
}

/** Kun darslari davomat holati bilan; vaqti va sonlari — davomat javobining oʻzidan. */
export const dayLessons = (day: DayAttendance, now: Date): HomeLesson[] =>
  [...day.lessons]
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((l) => ({
      id: l.lessonId,
      group: l.groupName,
      teacher: l.teacherName,
      room: null,
      start: l.startTime,
      end: l.endTime,
      state: lessonState({ ...l, date: day.date }, l, now),
      came: l.came,
      expected: l.expected,
    }));

export interface DaySummary {
  /** Davomat olinadigan darslar (bekor qilingani va oʻquvchisizi sanalmaydi). */
  total: number;
  taken: number;
  /** Tugagan, lekin davomati olinmagan. */
  ended: number;
}

export function daySummary(lessons: readonly HomeLesson[]): DaySummary {
  const real = lessons.filter((l) => l.state !== 'cancelled' && l.state !== 'noStudents');
  return {
    total: real.length,
    taken: real.filter((l) => l.state === 'marked').length,
    ended: real.filter((l) => l.state === 'mark').length,
  };
}

const ORDER = { absent: 0, excused: 1, late: 2 } as const;

/** Avval kelmaganlar, keyin sababli va kechikkanlar. */
export const sortAbsentees = (list: readonly DayAbsentee[]): DayAbsentee[] =>
  [...list].sort((a, b) => ORDER[a.status] - ORDER[b.status]);

export interface AttendanceDay {
  days: StripDay[];
  /** `undefined` — yuklanmoqda (yoki `failed`). */
  lessons: HomeLesson[] | undefined;
  absentees: DayAbsentee[];
  failed: boolean;
  retry: () => void;
}

/** Tanlangan kun va uning haftasi (oʻtgan hafta ham boʻlishi mumkin). */
export function useAttendanceDay(date: string, canSeeWeek: boolean): AttendanceDay {
  const clock = useClock();
  const week = useWeekLessons(date, canSeeWeek);
  const query = useDayAttendance(date);
  // Kun almashganda oldingi kunning javobi turadi — uni yangi kunga yozib boʻlmaydi.
  const day = query.data?.date === date ? query.data : undefined;
  return {
    days: homeWeek(date, week.data ?? []),
    lessons: day && dayLessons(day, new Date(clock.nowMs())),
    absentees: sortAbsentees(day?.absentees ?? []),
    failed: query.isError && !day,
    retry: () => void query.refetch(),
  };
}

const monthEnd = (month: string) => addDays(`${addDays(`${month}-28`, 4).slice(0, 7)}-01`, -1);

/** Oy darslari — kalendarda dars bor kunlar. */
export function useMonthLessons(month: string, enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: [...ORG_KEY, 'month', month],
    enabled,
    queryFn: () => api.request<LessonDto[]>(`/lessons?from=${month}-01&to=${monthEnd(month)}`),
    placeholderData: keepPreviousData,
  });
}

/** Kalendar kunlari: bugungacha, dars boʻlgan; belgilanmay qolgani qizil. Bugun — har doim. */
export function pickDays(
  lessons: readonly LessonDto[],
  old: readonly UnmarkedLessonItem[],
  today: string,
  labelOf: (date: string, alert: boolean) => string,
): Map<string, PickDay> {
  const alerts = new Set(old.map((l) => l.date));
  const held = lessons.filter((l) => l.status !== 'cancelled' && l.date <= today);
  const dates = new Set([...held.map((l) => l.date), today]);
  return new Map(
    [...dates].map((date) => {
      const alert = alerts.has(date);
      return [date, { tone: alert ? 'alert' : 'default', label: labelOf(date, alert) }];
    }),
  );
}
