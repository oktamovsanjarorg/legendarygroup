import type { UnmarkedLessonItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { DayStrip, ForbiddenState } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import {
  daySummary,
  pickDays,
  shortPerson,
  useAttendanceDay,
  useMonthLessons,
} from '../data/attendance-day.js';
import { useClock } from '../data/deps.js';
import type { HomeLesson } from '../data/home-lessons.js';
import { QueryView } from '../data/query-view.js';
import { pctText } from '../data/results-format.js';
import { resetResultsPeriod } from '../data/results-period.js';
import { spanRange, useOverview } from '../data/results.js';
import { perLesson, perStudent, useGroupMonth, useOldUnmarked } from '../data/staff-attendance.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { useGroup } from '../data/staff-groups.js';
import { MonthSheet } from '../screens/common/month-sheet.js';
import { AttendanceDayView, OldUnmarked } from '../screens/staff/attendance-day.js';
import { groupMonth } from '../data/group-month.js';
import { GroupMonthView } from '../screens/staff/attendance.js';
import { dayLabel } from '../screens/staff/calendar-week.js';
import { DayAbsentees } from '../screens/staff/day-absentees.js';
import { HomeLessons } from '../screens/staff/home-lessons.js';
import { useMe } from '../session/session.js';
import { LessonScreen } from './lesson.js';

function useOpen() {
  const navigate = useNavigate();
  return {
    lesson: (id: string) => void navigate({ to: '/staff/lessons/$id/attendance', params: { id } }),
    card: (id: string) => void navigate({ to: '/staff/lessons/$id', params: { id } }),
    month: () => {
      resetResultsPeriod();
      void navigate({ to: '/results/overview' });
    },
    student: (id: string) => void navigate({ to: '/staff/student/$id', params: { id } }),
  };
}

const d = t.staffDay;

const dayNote = (l: HomeLesson): string[] => [
  l.teacher ? shortPerson(l.teacher) : t.staffGroups.noTeacher,
  d.students.replace('{n}', String(l.expected)),
];

/** Kalendar: oyning dars bor kunlari; ochilgandagina yuklanadi. */
function DayCalendar(p: {
  date: string;
  today: string;
  old: readonly UnmarkedLessonItem[];
  canSeeMonth: boolean;
  onPick: (date: string) => void;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(p.date.slice(0, 7));
  const lessons = useMonthLessons(month, p.canSeeMonth).data ?? [];
  const days = pickDays(lessons, p.old, p.today, (date, alert) =>
    alert ? `${dayLabel(date)}, ${t.lessonDays.unmarked}` : dayLabel(date),
  );
  return (
    <MonthSheet
      label={d.calendar}
      month={month}
      last={p.today.slice(0, 7)}
      onMonth={setMonth}
      days={days}
      selected={p.date}
      onSelect={p.onPick}
      held={d.held}
      onClose={p.onClose}
    />
  );
}

function useMonthPct(can: boolean): string | undefined {
  const today = useClock().today();
  const month = useOverview('group', spanRange(today.slice(0, 7), 1), can);
  return can ? pctText(month.data?.total.attendancePct ?? null) : undefined;
}

function DayLessons(p: {
  date: string;
  today: string;
  day: ReturnType<typeof useAttendanceDay>;
  open: ReturnType<typeof useOpen>;
}) {
  const { lessons, failed, retry } = p.day;
  return (
    <HomeLessons
      date={p.date}
      today={p.today}
      lessons={lessons}
      failed={failed}
      onRetry={retry}
      note={dayNote}
      markNow
      onMark={p.open.lesson}
      onOpen={(id) => {
        const state = lessons?.find((l) => l.id === id)?.state;
        // Bekor qilingan yoki oʻquvchisiz darsda belgilanadigan narsa yoʻq — darsning oʻzi.
        (state === 'cancelled' || state === 'noStudents' ? p.open.card : p.open.lesson)(id);
      }}
    />
  );
}

function AttendanceDay({ canSeeGroups }: { canSeeGroups: boolean }) {
  const open = useOpen();
  const today = useClock().today();
  const [date, setDate] = useState(today);
  const [calendar, setCalendar] = useState(false);
  const day = useAttendanceDay(date, canSeeGroups);
  const old = useOldUnmarked(today).data ?? [];
  const monthPct = useMonthPct(canSeeGroups);
  const summary = day.lessons && daySummary(day.lessons);
  const pick = (next: string) => {
    setDate(next);
    setCalendar(false);
  };
  return (
    <>
      <AttendanceDayView
        date={date}
        today={today}
        week={
          canSeeGroups && (
            <DayStrip days={day.days} selected={date} today={today} onSelect={setDate} />
          )
        }
        summary={summary}
        monthPct={monthPct}
        onMonth={canSeeGroups ? open.month : undefined}
        onPickDay={() => setCalendar(true)}
        lessons={<DayLessons date={date} today={today} day={day} open={open} />}
        old={date === today && <OldUnmarked items={old} onMark={open.lesson} />}
        absentees={
          <DayAbsentees
            date={date}
            today={today}
            items={day.absentees}
            summary={summary}
            onStudent={open.student}
          />
        }
      />
      {calendar && (
        <DayCalendar
          date={date}
          today={today}
          old={old}
          canSeeMonth={canSeeGroups}
          onPick={pick}
          onClose={() => setCalendar(false)}
        />
      )}
    </>
  );
}

/** MS-13 Davomat (T-137, T-567): direktor va administrator — kunning hamma darsi. */
export function StaffAttendancePage() {
  const { permissions } = useMe();
  const navigate = useNavigate();
  if (!permissions.includes('attendance.edit_past'))
    return <ForbiddenState onHome={() => void navigate({ to: '/' })} />;
  return <AttendanceDay canSeeGroups={permissions.includes('group.view')} />;
}

export function StaffGroupAttendancePage() {
  const { id } = useParams({ from: '/staff/groups/$id/attendance' });
  const open = useOpen();
  const today = useClock().today();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const group = useGroup(id);
  return (
    <QueryView query={useGroupMonth(id, period)} rows={8}>
      {(g) => (
        <GroupMonthView
          groupName={group.data?.name ?? ''}
          period={period}
          current={today.slice(0, 7)}
          students={perStudent(g)}
          lessons={perLesson(g)}
          marks={groupMonth(g, today)}
          today={today}
          onStep={(s) => setPeriod(shiftPeriod(period, s))}
          onStudent={open.student}
          onLesson={open.lesson}
        />
      )}
    </QueryView>
  );
}

/** Dars (xodim): davomat va baho bitta ekranda, ustozdagidek (Sanjar 06:28Z; T-217, T-566). */
export function StaffLessonAttendancePage() {
  const { id } = useParams({ from: '/staff/lessons/$id/attendance' });
  const navigate = useNavigate();
  return (
    <LessonScreen
      id={id}
      onDay={(next) =>
        void navigate({
          to: '/staff/lessons/$id/attendance',
          params: { id: next },
          replace: true,
          resetScroll: false,
        })
      }
    />
  );
}
