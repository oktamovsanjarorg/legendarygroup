import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import {
  markState,
  perLesson,
  perStudent,
  useDayAttendance,
  useGroupMonth,
  useOldUnmarked,
} from '../data/staff-attendance.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { useGroup } from '../data/staff-groups.js';
import { addDays, atTashkent } from '../data/time.js';
import { AttendanceDayView, GroupMonthView } from '../screens/staff/attendance.js';
import { LessonScreen } from './lesson.js';

function useOpen() {
  const navigate = useNavigate();
  return {
    lesson: (id: string) => void navigate({ to: '/staff/lessons/$id/attendance', params: { id } }),
    student: (id: string) => void navigate({ to: '/staff/student/$id', params: { id } }),
  };
}

/** MS-13 Davomat nazorati (T-137). */
export function StaffAttendancePage() {
  const open = useOpen();
  const clock = useClock();
  const today = clock.today();
  const [date, setDate] = useState(today);
  const [group, setGroup] = useState<string | null>(null);
  const old = useOldUnmarked(today);
  const now = new Date(clock.nowMs());
  return (
    <QueryView query={useDayAttendance(date)} rows={8}>
      {(d) => (
        <AttendanceDayView
          date={date}
          today={today}
          lessons={d.lessons.map((lesson) => ({
            lesson,
            state: markState(lesson, atTashkent(d.date, lesson.startTime), now),
          }))}
          absentees={d.absentees}
          oldUnmarked={date === today ? (old.data ?? []) : []}
          onStep={(s) => setDate(addDays(date, s))}
          onDate={(d) => setDate(d > today ? today : d)}
          group={group}
          onGroup={setGroup}
          onLesson={open.lesson}
          onStudent={open.student}
        />
      )}
    </QueryView>
  );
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
