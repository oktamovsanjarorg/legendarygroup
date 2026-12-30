import type { GroupLessonDay } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { PickDay } from '@lg/ui-tg';
import { dayLabel, dayName } from '../staff/calendar-week.js';

const d = t.lessonDays;

/** Ochiq dars: roʻyxat hali kelmagan yoki unda yoʻq (kelajakdagi) boʻlsa ham qatorda koʻrinadi. */
export type OpenLesson = Pick<GroupLessonDay, 'id' | 'date' | 'startTime' | 'endTime'>;

const at = (l: OpenLesson) => `${l.date} ${l.startTime}`;

/** Roʻyxat va ochiq dars, vaqt tartibida. */
export function withOpen(
  lessons: readonly GroupLessonDay[],
  open: OpenLesson,
): readonly GroupLessonDay[] {
  if (lessons.some((l) => l.id === open.id)) return lessons;
  return [...lessons, { ...open, state: 'idle' as const }].sort((a, b) =>
    at(a).localeCompare(at(b)),
  );
}

export function neighbours(lessons: readonly GroupLessonDay[], id: string) {
  const i = lessons.findIndex((l) => l.id === id);
  return { prev: lessons[i - 1], next: i < 0 ? undefined : lessons[i + 1] };
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);

function relative(l: OpenLesson, today: string, last: boolean): string {
  const n = daysBetween(l.date, today);
  if (n < 0) return d.future;
  if (n === 0) return d.today;
  if (last) return d.last;
  return n === 1 ? d.yesterday : d.ago.replace('{n}', String(n));
}

/** «Seshanba, 29-dekabr» va ostida «3 kun oldin»; bir kunda ikki dars boʻlsa — vaqti, eski yilda — yili. */
export function dayTitle(lessons: readonly GroupLessonDay[], open: OpenLesson, today: string) {
  const year = open.date.slice(0, 4);
  const several = lessons.filter((l) => l.date === open.date).length > 1;
  return {
    title: `${dayName(open.date)}, ${dayLabel(open.date)}`,
    note: [
      year !== today.slice(0, 4) && year,
      relative(open, today, lessons.at(-1)?.id === open.id),
      several && open.startTime,
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

/** Kalendar katakchalari: kunda birorta belgilanmagan dars boʻlsa — qizil. */
export function calendarDays(lessons: readonly GroupLessonDay[]): Map<string, PickDay> {
  const out = new Map<string, PickDay>();
  for (const { date } of lessons) {
    if (out.has(date)) continue;
    const own = lessons.filter((l) => l.date === date);
    const alert = own.some((l) => l.state === 'unmarked');
    out.set(date, {
      tone: alert ? 'alert' : 'default',
      label: alert ? `${dayLabel(date)}, ${d.unmarked}` : dayLabel(date),
      count: own.length,
    });
  }
  return out;
}
