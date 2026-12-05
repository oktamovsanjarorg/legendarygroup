import { miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import {
  type SaveResult,
  useLessonAttendance,
  useMarkAttendance,
  useRequestAttendanceEdit,
} from '../data/attendance.js';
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
import { AttendanceView } from '../screens/teacher/attendance.js';
import { LessonTabs } from '../screens/teacher/lesson-tabs.js';
import { useMe } from '../session/session.js';
import { ErrorNotice, OkNotice } from './notice.js';

const c = t.staffAttendance;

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

/** Dars davomati (xodim): o'tgan kun — sabab majburiy; yopilgan oy — Director'ga so'rov (BR-30). */
export function StaffLessonAttendancePage() {
  const { id } = useParams({ from: '/staff/lessons/$id/attendance' });
  const today = useClock().today();
  const canRequest = useMe().permissions.includes('payment.create');
  const query = useLessonAttendance(id);
  const mark = useMarkAttendance(id);
  const request = useRequestAttendanceEdit(id);
  const [reason, setReason] = useState('');
  const [result, setResult] = useState<SaveResult | null>(null);
  const navigate = useNavigate();
  const toGrades = () => void navigate({ to: '/lesson/$id/grades', params: { id } });
  if (request.isSuccess)
    return <OkNotice text={c.requestsSent.replace('{n}', String(request.data))} />;
  return (
    <QueryView query={query} rows={8}>
      {(d) => {
        const closed = !d.canEdit && canRequest && d.date.slice(0, 7) < today.slice(0, 7);
        const past = d.date < today;
        return (
          <>
            <LessonTabs active="attendance" onChange={(tab) => tab === 'grades' && toGrades()} />
            <ErrorNotice error={mark.error ?? request.error} />
            {closed && (
              <p className="mx-4 mt-3 rounded-xl bg-warning-bg p-3 text-sm text-warning">
                {c.monthClosed}
              </p>
            )}
            <AttendanceView
              lesson={d.lesson}
              students={d.students}
              saved={d.saved}
              saving={mark.isPending || request.isPending}
              readOnly={!d.canEdit && !closed}
              readOnlyText={c.locked}
              reason={past ? { value: reason, onChange: setReason } : undefined}
              quietUntil={result?.kind === 'saved' ? result.quietUntil : null}
              queuedOffline={result?.kind === 'queued'}
              onGrades={toGrades}
              onSave={(marks) =>
                closed
                  ? request.mutate({ marks, saved: d.saved, reason: reason.trim() })
                  : mark.mutate(
                      { marks, reason: past ? reason.trim() : undefined },
                      { onSuccess: setResult },
                    )
              }
            />
          </>
        );
      }}
    </QueryView>
  );
}
