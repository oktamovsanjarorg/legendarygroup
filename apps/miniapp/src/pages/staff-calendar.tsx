import type { LessonDto } from '@lg/contracts';
import { useWide } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { groupTones } from '../data/group-tones.js';
import { QueryView } from '../data/query-view.js';
import {
  type CalendarDay,
  lessonActions,
  lessonNow,
  useCalendarDay,
  useHolidays,
  useLesson,
  useWeekLessons,
} from '../data/staff-calendar.js';
import { useNarrowList } from '../desk/pane.js';
import { WeekGridPage } from './staff-week-grid.js';
import { useStaffCall } from '../data/staff-call.js';
import { addDays, weekDates } from '../data/time.js';
import { useCloseBack } from '../history-back.js';
import { CalendarView } from '../screens/staff/calendar.js';
import { weekRange } from '../screens/staff/calendar-week.js';
import { HolidaysView } from '../screens/staff/holidays.js';
import { type LessonActionsProps, LessonSheet, LessonView } from '../screens/staff/lesson-card.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

export const names = (list: readonly { id: string; fullName: string }[] = []) =>
  list.map((x) => ({ id: x.id, name: x.fullName }));

export function useToLesson() {
  const navigate = useNavigate();
  return (id: string) => void navigate({ to: '/staff/lessons/$id', params: { id }, replace: true });
}

/** Dars amallari: oyna, dars sahifasi va kompyuterdagi oʻng panel — bitta joydan. */
function useLessonProps(lesson: LessonDto) {
  const navigate = useNavigate();
  const me = useMe();
  const clock = useClock();
  const today = clock.today();
  const call = useStaffCall();
  const params = { id: lesson.id };
  const props: LessonActionsProps = {
    lesson,
    can: lessonActions(lesson, today, clock.now()),
    tells: me.permissions.includes('announcement.send'),
    busy: call.isPending,
    onAttendance: () => void navigate({ to: '/staff/lessons/$id/attendance', params }),
    onGrades: () => void navigate({ to: '/lesson/$id/grades', params }),
    onGroup: () => void navigate({ to: '/staff/groups/$id', params: { id: lesson.group.id } }),
    onCancel: () => void navigate({ to: '/staff/lessons/$id/cancel', params }),
    onMove: () => void navigate({ to: '/staff/lessons/$id/move', params }),
    onMakeup: () => void navigate({ to: '/staff/lessons/$id/makeup', params }),
    onReplace: () => void navigate({ to: '/staff/lessons/$id/replace', params }),
    onRestore: () => call.mutate({ path: `/lessons/${lesson.id}/restore` }),
  };
  return { props, error: call.error, today };
}

function OpenLesson({ lesson, onClose }: { lesson: LessonDto; onClose: () => void }) {
  const { props, error, today } = useLessonProps(lesson);
  return (
    <>
      <ErrorNotice error={error} />
      <LessonSheet {...props} today={today} onClose={onClose} />
    </>
  );
}

const weekStrip = (week: readonly string[], list: readonly LessonDto[]) =>
  week.map((d) => {
    const count = list.filter((l) => l.date === d && l.status !== 'cancelled').length;
    return { date: d, day: Number(d.slice(8)), busy: count > 0, count };
  });

function CalendarLoaded({
  list,
  day,
  openSheet = null,
  onSheetClose,
}: {
  list: readonly LessonDto[];
  day: CalendarDay;
  /** Telefonda dars havolasidan kirilganda ochiq turadigan oyna. */
  openSheet?: string | null;
  onSheetClose?: () => void;
}) {
  const navigate = useNavigate();
  const wide = useWide();
  const narrow = useNarrowList();
  const clock = useClock();
  const { id: openId } = useParams({ strict: false });
  const [sheetId, setSheetId] = useState<string | null>(openSheet);
  const { date, setDate, today } = day;
  const week = weekDates(date);
  const sheet = wide ? undefined : list.find((l) => l.id === sheetId);
  const lessons = list
    .filter((l) => l.date === date)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const range = weekRange(week[0] ?? date, week[6] ?? date);
  const tones = groupTones(list.map((l) => l.group));
  const step = (n: -1 | 1) => setDate(addDays(date, n * 7));
  const open = (l: LessonDto) => void navigate({ to: '/staff/lessons/$id', params: { id: l.id } });
  const extra = () => void navigate({ to: '/staff/calendar/new' });
  // Kompyuterda dars tanlanmagan — butun hafta; tanlansa — yonida kun roʻyxati.
  if (wide && !narrow) return <WeekGridPage list={list} day={day} onOpen={open} />;
  return (
    <>
      <CalendarView
        range={range}
        week={weekStrip(week, list)}
        today={today}
        selected={date}
        lessons={lessons}
        tones={tones}
        now={(l) => lessonNow(l, clock.now())}
        openId={openId}
        onSelect={setDate}
        onWeek={step}
        onOpen={(l) =>
          // Bekor boʻlgan darsning oʻz sahifasi bor; qolganlari telefonda oynada.
          wide || l.status === 'cancelled' ? open(l) : setSheetId(l.id)
        }
        onExtra={extra}
      />
      {sheet && (
        <OpenLesson
          lesson={sheet}
          onClose={() => {
            setSheetId(null);
            onSheetClose?.();
          }}
        />
      )}
    </>
  );
}

/** MS-22 Dars jadvali (T-569): telefonda dars — oynada, kompyuterda — yonida. */
export function StaffCalendarPage() {
  const day = useCalendarDay();
  return (
    <QueryView query={useWeekLessons(day.date)} rows={6}>
      {(list) => <CalendarLoaded list={list} day={day} />}
    </QueryView>
  );
}

function LessonLoaded({ lesson }: { lesson: LessonDto }) {
  const { props, error } = useLessonProps(lesson);
  return (
    <>
      <ErrorNotice error={error} />
      <LessonView {...props} />
    </>
  );
}

/** Telefonda dars havolasi: shu kunning jadvali va darsning oynasi (alohida sahifa yoʻq). */
function LessonInCalendar({ lesson }: { lesson: LessonDto }) {
  const navigate = useNavigate();
  const today = useClock().today();
  const close = useCloseBack(() => void navigate({ to: '/staff/calendar', replace: true }));
  const [date, setDate] = useState(lesson.date);
  return (
    <QueryView query={useWeekLessons(date)} rows={6}>
      {(list) => (
        <CalendarLoaded
          key={lesson.id}
          list={list}
          day={{ date, setDate, today }}
          openSheet={lesson.id}
          onSheetClose={close}
        />
      )}
    </QueryView>
  );
}

export function StaffLessonPage() {
  const { id } = useParams({ from: '/staff/lessons/$id' });
  const wide = useWide();
  return (
    <QueryView query={useLesson(id)}>
      {(l) =>
        wide || l.status === 'cancelled' ? (
          <LessonLoaded lesson={l} />
        ) : (
          <LessonInCalendar lesson={l} />
        )
      }
    </QueryView>
  );
}

/** Ochilganda — eng yaqin bayrami bor yil: dekabr oxirida keyingisi. */
function useHolidayYear(today: string) {
  const now = Number(today.slice(0, 4));
  const [picked, setYear] = useState<number | null>(null);
  const current = useHolidays(now);
  const next = useHolidays(now + 1);
  const passed = current.data?.every((h) => h.date < today) && (next.data?.length ?? 0) > 0;
  const year = picked ?? (passed ? now + 1 : now);
  const chosen = useHolidays(year);
  // Yil aniq boʻlguncha joriy yil boʻsh koʻrinib oʻtmasin.
  return { year, setYear, query: picked === null && next.isPending ? next : chosen };
}

export function StaffHolidaysPage() {
  const today = useClock().today();
  const { year, setYear, query } = useHolidayYear(today);
  const call = useStaffCall();
  return (
    <QueryView query={query}>
      {(items) => (
        <>
          <ErrorNotice error={call.error} />
          <HolidaysView
            year={year}
            today={today}
            items={items}
            saving={call.isPending}
            onYear={(s) => setYear(year + s)}
            onAdd={(body) => call.mutate({ path: '/holidays', body })}
            onDelete={(d) => call.mutate({ path: `/holidays/${d}`, method: 'DELETE' })}
          />
        </>
      )}
    </QueryView>
  );
}
