import type { GroupDetail } from '@lg/contracts';
import { dayLessons } from './attendance-day.js';
import { useClock } from './deps.js';
import type { HomeLesson } from './home-lessons.js';
import { spanRange, useOverview } from './results.js';
import { useDayAttendance } from './staff-attendance.js';
import { weekDates } from './time.js';

/** Kunda bir nechta dars boʻlsa: davomati kutayotgani, keyin boshlanmagani, boʻlmasa oxirgisi. */
export const pickLesson = (lessons: readonly HomeLesson[]): HomeLesson | undefined =>
  lessons.find((l) => l.state === 'mark' || l.state === 'now') ??
  lessons.find((l) => l.state === 'later') ??
  lessons.at(-1);

/** Guruhning bugungi darsi; `loading` — bugun dars kuni, holati hali kelmadi. */
export function useGroupToday(group: GroupDetail | undefined, can: boolean) {
  const clock = useClock();
  const today = clock.today();
  const query = useDayAttendance(today, can);
  const day = query.data?.date === today ? query.data : undefined;
  const mine = day && { ...day, lessons: day.lessons.filter((l) => l.groupId === group?.id) };
  const expected =
    group?.slots.some((s) => s.weekday === weekDates(today).indexOf(today) + 1) ?? false;
  return {
    lesson: mine && pickLesson(dayLessons(mine, new Date(clock.nowMs()))),
    loading: can && expected && !day && query.isFetching,
  };
}

export interface GroupNumbers {
  attendance: number | null;
  homework: number | null;
  tests: number | null;
}

/** Shu oydagi davomat, uyga vazifa va test — «Natijalar»dagi shu guruh qatori bilan bir xil. */
export function useGroupNumbers(groupId: string): GroupNumbers | undefined {
  const month = useClock().today().slice(0, 7);
  const { data } = useOverview('group', spanRange(month, 1));
  if (!data) return undefined;
  const row = data.rows.find((r) => r.id === groupId);
  return {
    attendance: row?.attendancePct ?? null,
    homework: row?.homeworkPct ?? null,
    tests: row?.testPct ?? null,
  };
}
