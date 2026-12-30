import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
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
  type LessonWhen,
  useCalendarDay,
  useHolidays,
  useLesson,
  useWeekLessons,
} from '../data/staff-calendar.js';
import { useStaffCall } from '../data/staff-call.js';
import { useTeachers } from '../data/staff-groups.js';
import { useGroups, useRooms } from '../data/staff-org.js';
import { addDays, weekDates } from '../data/time.js';
import { CalendarView } from '../screens/staff/calendar.js';
import { weekRange } from '../screens/staff/calendar-week.js';
import { HolidaysView } from '../screens/staff/holidays.js';
import { type LessonActionsProps, LessonSheet, LessonView } from '../screens/staff/lesson-card.js';
import {
  ExtraLessonView,
  LessonReplaceView,
  LessonWhenView,
} from '../screens/staff/lesson-forms.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

const c = t.staffCalendar;
const names = (list: readonly { id: string; fullName: string }[] = []) =>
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

function CalendarLoaded({ list, day }: { list: readonly LessonDto[]; day: CalendarDay }) {
  const navigate = useNavigate();
  const wide = useWide();
  const clock = useClock();
  const { id: openId } = useParams({ strict: false });
  const [sheetId, setSheetId] = useState<string | null>(null);
  const { date, setDate, today } = day;
  const week = weekDates(date);
  const sheet = wide ? undefined : list.find((l) => l.id === sheetId);
  const lessons = list
    .filter((l) => l.date === date)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  return (
    <>
      <CalendarView
        range={weekRange(week[0] ?? date, week[6] ?? date)}
        week={week.map((d) => {
          const count = list.filter((l) => l.date === d && l.status !== 'cancelled').length;
          return { date: d, day: Number(d.slice(8)), busy: count > 0, count };
        })}
        today={today}
        selected={date}
        lessons={lessons}
        tones={groupTones(list.map((l) => l.group))}
        now={(l) => lessonNow(l, clock.now())}
        openId={openId}
        onSelect={setDate}
        onWeek={(step) => setDate(addDays(date, step * 7))}
        onOpen={(l) =>
          wide
            ? void navigate({ to: '/staff/lessons/$id', params: { id: l.id } })
            : setSheetId(l.id)
        }
        onExtra={() => void navigate({ to: '/staff/calendar/new' })}
      />
      {sheet && <OpenLesson lesson={sheet} onClose={() => setSheetId(null)} />}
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

export function StaffLessonPage() {
  const { id } = useParams({ from: '/staff/lessons/$id' });
  return <QueryView query={useLesson(id)}>{(l) => <LessonLoaded lesson={l} />}</QueryView>;
}

const later = (a: string, b: string) => (a > b ? a : b);
const initialWhen = (l: LessonDto, today: string): LessonWhen => ({
  date: later(l.date, today),
  startTime: l.startTime,
  endTime: l.endTime,
});

function WhenForm({ lesson, mode }: { lesson: LessonDto; mode: 'move' | 'makeup' }) {
  const toLesson = useToLesson();
  const today = useClock().today();
  const rooms = useRooms();
  const call = useStaffCall<LessonDto>();
  return (
    <>
      <ErrorNotice error={call.error ?? rooms.error} />
      <LessonWhenView
        title={c[mode]}
        initial={initialWhen(lesson, today)}
        today={today}
        rooms={rooms.data ?? []}
        withReason={mode === 'move'}
        saving={call.isPending}
        onSave={(when, reason) =>
          call.mutate(
            {
              path: `/lessons/${lesson.id}/${mode}`,
              body: mode === 'move' ? { ...when, reason } : when,
            },
            { onSuccess: (l) => toLesson(l.makeupLessonId ?? l.id) },
          )
        }
      />
    </>
  );
}

export function StaffLessonMovePage() {
  const { id } = useParams({ from: '/staff/lessons/$id/move' });
  return <QueryView query={useLesson(id)}>{(l) => <WhenForm lesson={l} mode="move" />}</QueryView>;
}

export function StaffLessonMakeupPage() {
  const { id } = useParams({ from: '/staff/lessons/$id/makeup' });
  return (
    <QueryView query={useLesson(id)}>{(l) => <WhenForm lesson={l} mode="makeup" />}</QueryView>
  );
}

export function StaffLessonReplacePage() {
  const { id } = useParams({ from: '/staff/lessons/$id/replace' });
  const toLesson = useToLesson();
  const rooms = useRooms();
  const teachers = useTeachers();
  const call = useStaffCall();
  return (
    <QueryView query={useLesson(id)}>
      {(l) => (
        <>
          <ErrorNotice error={call.error ?? rooms.error ?? teachers.error} />
          <LessonReplaceView
            teachers={names(teachers.data)}
            rooms={rooms.data ?? []}
            teacherId={l.isSubstitute ? (l.teacher?.id ?? null) : null}
            roomId={l.roomOverridden ? (l.room?.id ?? null) : null}
            saving={call.isPending}
            onSave={(body) =>
              call.mutate(
                { path: `/lessons/${id}`, method: 'PATCH', body },
                { onSuccess: () => toLesson(id) },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}

export function StaffLessonNewPage() {
  const toLesson = useToLesson();
  const today = useClock().today();
  const rooms = useRooms();
  const call = useStaffCall<LessonDto>();
  return (
    <QueryView query={useGroups()}>
      {(groups) => (
        <>
          <ErrorNotice error={call.error ?? rooms.error} />
          <ExtraLessonView
            groups={groups}
            rooms={rooms.data ?? []}
            initial={{ date: today, startTime: '', endTime: '' }}
            today={today}
            saving={call.isPending}
            onSave={(body) =>
              call.mutate({ path: '/lessons', body }, { onSuccess: (l) => toLesson(l.id) })
            }
          />
        </>
      )}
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
