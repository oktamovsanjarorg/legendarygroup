import type { LessonDto } from '@lg/contracts';
import { type IconTone } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useClock } from '../data/deps.js';
import { groupTones } from '../data/group-tones.js';
import { type CalendarDay, lessonNow } from '../data/staff-calendar.js';
import { addDays, weekDates } from '../data/time.js';
import type { GridLesson } from '../screens/common/week-grid.js';
import { CalendarGridView } from '../screens/staff/calendar-grid.js';
import { lessonWhere, weekRange } from '../screens/staff/calendar-week.js';

const gridLesson = (
  l: LessonDto,
  tones: ReadonlyMap<string, IconTone>,
  now: boolean,
): GridLesson => ({
  id: l.id,
  date: l.date,
  start: l.startTime,
  end: l.endTime,
  title: l.group.name,
  lines: lessonWhere(l),
  tone: tones.get(l.group.id),
  off: l.status === 'cancelled',
  now,
});

/** Kompyuterdagi haftalik jadval: dars bosilsa — yonida ochiladi. */
export function WeekGridPage(p: {
  list: readonly LessonDto[];
  day: CalendarDay;
  onOpen: (l: LessonDto) => void;
}) {
  const navigate = useNavigate();
  const clock = useClock();
  const { date, setDate, today } = p.day;
  const week = weekDates(date);
  const tones = groupTones(p.list.map((l) => l.group));
  return (
    <CalendarGridView
      range={weekRange(week[0] ?? date, week[6] ?? date)}
      days={week}
      today={today}
      lessons={p.list.map((l) => gridLesson(l, tones, lessonNow(l, clock.now())))}
      showToday={!week.includes(today)}
      onToday={() => setDate(today)}
      onWeek={(step) => setDate(addDays(date, step * 7))}
      onExtra={() => void navigate({ to: '/staff/calendar/new' })}
      onOpen={(id) => {
        const lesson = p.list.find((x) => x.id === id);
        if (!lesson) return;
        setDate(lesson.date);
        p.onOpen(lesson);
      }}
    />
  );
}
