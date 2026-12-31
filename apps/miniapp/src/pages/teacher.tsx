import { formatTime, miniappMessages as t } from '@lg/i18n';
import { useWide } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { pickLesson } from '../data/group-today.js';
import { QueryView } from '../data/query-view.js';
import { groupTones } from '../data/group-tones.js';
import { groupMonth } from '../data/group-month.js';
import { useGroupMonth } from '../data/staff-attendance.js';
import { useTeacherGroup, useTeacherWeek } from '../data/teacher.js';
import { useTeacherDay } from '../data/teacher-day.js';
import { useTeacherStudents } from '../data/teacher-students.js';
import { addDays } from '../data/time.js';
import type { GridLesson } from '../screens/common/week-grid.js';
import { weekRange } from '../screens/staff/calendar-week.js';
import { GroupView, type GroupViewProps } from '../screens/teacher/group.js';
import { GroupDeskView } from '../screens/teacher/group-desk.js';
import { type ScheduleLesson, ScheduleView } from '../screens/teacher/schedule.js';
import { ScheduleGridView } from '../screens/teacher/schedule-grid.js';
import { useMe } from '../session/session.js';
import { useGroupInviteAction } from './group-invite.js';

const gridLessons = (
  days: readonly string[],
  byDay: (date: string) => readonly ScheduleLesson[],
  now: number,
): GridLesson[] => {
  const all = days.flatMap((date) => byDay(date).map((l) => ({ date, l })));
  const tones = groupTones(all.map(({ l }) => ({ id: l.groupName, name: l.groupName })));
  return all.map(({ date, l }) => ({
    id: l.id,
    date,
    start: formatTime(l.startsAt),
    end: formatTime(l.endsAt),
    title: l.groupName,
    lines: [l.courseName, l.room, l.substitute ? t.teacherHome.substitute : ''].filter(Boolean),
    tone: tones.get(l.groupName),
    off: false,
    now: l.startsAt.getTime() <= now && now < l.endsAt.getTime(),
  }));
};

/** Ustozning jadvali va guruhi (T-114) — haqiqiy API. Kompyuterda — butun hafta. */
export function TeacherSchedulePage() {
  const clock = useClock();
  const navigate = useNavigate();
  const wide = useWide();
  const today = clock.today();
  const [selected, setSelected] = useState(today);
  const query = useTeacherWeek(selected);
  const open = (id: string) => void navigate({ to: '/lesson/$id', params: { id } });
  return (
    <QueryView query={query}>
      {({ days, byDay }) => {
        const dates = days.map((d) => d.date);
        return wide ? (
          <ScheduleGridView
            range={weekRange(dates[0] ?? selected, dates[6] ?? selected)}
            days={dates}
            today={today}
            lessons={gridLessons(dates, byDay, clock.nowMs())}
            showToday={!dates.includes(today)}
            onToday={() => setSelected(today)}
            onWeek={(n) => setSelected(addDays(selected, n * 7))}
            onOpen={open}
          />
        ) : (
          <ScheduleView
            week={days}
            today={today}
            now={clock.nowMs()}
            selected={selected}
            lessons={byDay(selected)}
            onSelect={setSelected}
            onWeek={(n) => setSelected(addDays(selected, n * 7))}
            onToday={() => setSelected(today)}
            onOpen={(l) => open(l.id)}
          />
        );
      }}
    </QueryView>
  );
}

function Body(p: GroupViewProps) {
  return useWide() ? <GroupDesk {...p} /> : <GroupView {...p} />;
}

function GroupDesk(p: GroupViewProps) {
  const today = useClock().today();
  const query = useGroupMonth(p.group.id, today.slice(0, 7));
  const { list } = useTeacherStudents();
  const marks = query.data?.groupId === p.group.id ? groupMonth(query.data, today) : undefined;
  const noBot = list && new Set(list.filter((s) => s.noBot).map((s) => s.id));
  return <GroupDeskView {...p} marks={marks} today={today} noBot={noBot} />;
}

/** MT-05 guruh sahifasi (T-114). */
export function TeacherGroupPage() {
  const { id } = useParams({ from: '/group/$id' });
  const me = useMe();
  const navigate = useNavigate();
  const query = useTeacherGroup(id, me.id);
  const invite = useGroupInviteAction(id, query.data?.group.name ?? '');
  const today = useTeacherDay(useClock().today());
  const now = pickLesson(today.lessons?.filter((l) => l.groupId === id) ?? []);
  return (
    <QueryView query={query} empty={{ when: (d) => d === null, title: t.groups.empty }}>
      {(d) =>
        d && (
          <>
            <Body
              group={d.group}
              invite={invite.action}
              students={d.students}
              schedule={d.schedule}
              // Boshlanmagan darsda son hali serverdan kelmagan — roʻyxatdagisi koʻrsatiladi.
              now={now && { ...now, expected: now.expected || d.students.length }}
              onNow={(lessonId) => void navigate({ to: '/lesson/$id', params: { id: lessonId } })}
              onStudent={(st) =>
                void navigate({
                  to: '/group/$groupId/student/$id',
                  params: { groupId: id, id: st.id },
                })
              }
              onTests={() => void navigate({ to: '/group/$id/tests', params: { id } })}
              onOral={() => void navigate({ to: '/group/$id/oral', params: { id } })}
              onJournal={() =>
                void navigate({ to: '/results/journal/$groupId', params: { groupId: id } })
              }
              onCodes={() => void navigate({ to: '/group/$id/codes', params: { id } })}
              onAnnounce={
                d.group.role === 'main'
                  ? () => void navigate({ to: '/group/$id/announce', params: { id } })
                  : undefined
              }
            />
            {invite.sheet}
          </>
        )
      }
    </QueryView>
  );
}
