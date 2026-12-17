import { miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useLessonAttendance } from '../data/attendance.js';
import { useLessonGrades } from '../data/grades.js';
import { editDeadline } from '../data/student-map.js';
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
import { LessonView } from '../screens/teacher/lesson.js';
import { useResultsLink, useSaveLesson } from './lesson.js';
import { ErrorNotice } from './notice.js';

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

/** Dars (xodim): davomat va baho bitta ekranda, ustozdagidek (Sanjar 06:28Z; T-217); o'tgan kun — sabab (BR-30). */
export function StaffLessonAttendancePage() {
  const { id } = useParams({ from: '/staff/lessons/$id/attendance' });
  const clock = useClock();
  const today = clock.today();
  const att = useLessonAttendance(id);
  const gradesQuery = useLessonGrades(id);
  const [reason, setReason] = useState('');
  const past = (att.data?.date ?? today) < today;
  const s = useSaveLesson(id, past ? reason.trim() : undefined);
  const results = useResultsLink();
  return (
    <QueryView query={att} rows={8}>
      {(a) => (
        <QueryView query={gradesQuery} rows={8}>
          {(gr) => (
            <>
              <ErrorNotice error={s.error} />
              <LessonView
                lesson={a.lesson}
                students={a.students}
                saved={a.saved}
                attendanceLocked={a.canEdit ? undefined : c.locked}
                grades={gr.kinds.length > 0 ? gr : null}
                gradesLocked={clock.nowMs() > editDeadline(gr.date).getTime()}
                saving={s.saving}
                onSave={s.save}
                onResults={results(a.groupId)}
                reason={past ? { value: reason, onChange: setReason } : undefined}
              />
            </>
          )}
        </QueryView>
      )}
    </QueryView>
  );
}
