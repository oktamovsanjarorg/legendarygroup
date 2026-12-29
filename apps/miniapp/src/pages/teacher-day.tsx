import { miniappMessages as t } from '@lg/i18n';
import { DayStrip, type QuickAction } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { Coins, Plus } from 'lucide-react';
import { useState } from 'react';
import { useChatWaiting } from '../data/chat.js';
import { useClock } from '../data/deps.js';
import { resetResultsPeriod } from '../data/results-period.js';
import { spanRange, useOverview } from '../data/results.js';
import { useOldLessons, useTeacherDay } from '../data/teacher-day.js';
import { useTeacherTests } from '../data/teacher-tests.js';
import { teacherTodos } from '../data/teacher-todo.js';
import { ResultsHomeCard } from '../screens/results/home-card.js';
import { HomeLessons } from '../screens/staff/home-lessons.js';
import { STAFF_ICONS, toneOf } from '../screens/staff/menu-icons.js';
import { TeacherAttendanceView } from '../screens/teacher/day.js';
import { lessonNote } from '../screens/teacher/lesson-note.js';
import { TeacherTodayView } from '../screens/teacher/today.js';
import { useMe } from '../session/session.js';

type Can = (permission: string) => boolean;

/** Hafta qatori va tanlangan kun darslari — «Bugun» va «Davomat»da bir xil. */
function useDayBlocks(o: { markNow: boolean; schedule: boolean }) {
  const navigate = useNavigate();
  const today = useClock().today();
  const [date, setDate] = useState(today);
  const current = useTeacherDay(today);
  const picked = useTeacherDay(date);
  // Kompyuterda oʻngda ochiq dars (`/lesson/$id`).
  const { id: openId } = useParams({ strict: false });
  const open = (id: string) => void navigate({ to: '/lesson/$id', params: { id } });
  return {
    today,
    date,
    open,
    openId,
    lessons: current.lessons,
    waiting: current.waiting,
    week: <DayStrip days={picked.days} selected={date} today={today} onSelect={setDate} />,
    list: (
      <HomeLessons
        date={date}
        today={today}
        lessons={picked.lessons}
        failed={picked.failed}
        onRetry={picked.retry}
        note={lessonNote}
        markNow={o.markNow}
        onMark={open}
        onOpen={open}
        openId={openId}
        onSchedule={o.schedule ? () => void navigate({ to: '/schedule' }) : undefined}
      />
    ),
  };
}

const h = t.teacherHome;

/** Har kuni kerak boʻladigan toʻrtta ish; ruxsatga qarab. */
function useActions(can: Can): QuickAction[] {
  const navigate = useNavigate();
  const results = () => {
    resetResultsPeriod();
    void navigate({ to: '/results/overview' });
  };
  const all: (QuickAction & { permission: string })[] = [
    {
      key: 'test',
      permission: 'test.manage',
      label: h.actions.test,
      icon: Plus,
      tone: 'violet',
      onClick: () => void navigate({ to: '/tests/new' }),
    },
    {
      key: 'announce',
      permission: 'announcement.send',
      label: h.actions.announce,
      icon: STAFF_ICONS.announcements,
      tone: toneOf('announcements'),
      onClick: () => void navigate({ to: '/pick/$action', params: { action: 'announce' } }),
    },
    {
      key: 'results',
      permission: 'group.view',
      label: h.actions.results,
      icon: STAFF_ICONS.results,
      tone: toneOf('results'),
      onClick: results,
    },
    {
      key: 'payroll',
      permission: 'payroll.view_own',
      label: h.actions.payroll,
      icon: Coins,
      tone: 'green',
      onClick: () => void navigate({ to: '/payroll' }),
    },
  ];
  return all.filter((a) => can(a.permission));
}

/** MT-01 Bugun (T-557). Har blok oʻzicha yuklanadi: bittasi kelmasa ham qolgani ishlaydi. */
export function TeacherTodayPage() {
  const me = useMe();
  const navigate = useNavigate();
  const clock = useClock();
  const can: Can = (p) => me.permissions.includes(p);
  const day = useDayBlocks({ markNow: false, schedule: false });
  const chat = useChatWaiting(can('chat.handle_own')).data ?? 0;
  const tests = useTeacherTests(undefined, can('test.manage')).data ?? [];
  const month = useOverview('group', spanRange(day.today.slice(0, 7), 1), can('group.view'));
  const todos = teacherTodos({
    chat,
    tests: tests.filter((x) => x.state === 'open'),
    behind: month.data?.total.attention ?? 0,
    nowMs: clock.nowMs(),
  });
  const go = (to: string, params?: Record<string, string>) => {
    if (to.startsWith('/results')) resetResultsPeriod();
    void navigate({ to, params });
  };
  return (
    <TeacherTodayView
      today={day.today}
      lessons={day.lessons}
      week={day.week}
      list={day.list}
      onMark={day.open}
      actions={useActions(can)}
      todos={todos}
      onTodo={(i) => go(i.to, i.params)}
      results={
        can('group.view') && (
          <ResultsHomeCard
            total={month.data?.total}
            failed={month.isError}
            onOpen={() => go('/results/overview')}
          />
        )
      }
    />
  );
}

/** MT-17 Davomat (T-557). */
export function TeacherAttendancePage() {
  const day = useDayBlocks({ markNow: true, schedule: true });
  const old = useOldLessons();
  return (
    <TeacherAttendanceView
      waiting={day.waiting === undefined ? undefined : day.waiting + old.length}
      week={day.week}
      list={day.list}
      old={day.date === day.today ? old : []}
      onMark={day.open}
      openId={day.openId}
    />
  );
}
