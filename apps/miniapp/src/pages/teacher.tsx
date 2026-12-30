import { miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { pickLesson } from '../data/group-today.js';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroup, useTeacherWeek } from '../data/teacher.js';
import { useTeacherDay } from '../data/teacher-day.js';
import { GroupView } from '../screens/teacher/group.js';
import { ScheduleView } from '../screens/teacher/schedule.js';
import { useMe } from '../session/session.js';
import { useGroupInviteAction } from './group-invite.js';

/** Ustozning jadvali va guruhi (T-114) — haqiqiy API. */
export function TeacherSchedulePage() {
  const clock = useClock();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(() => clock.today());
  const query = useTeacherWeek(selected);
  return (
    <QueryView query={query}>
      {({ days, byDay }) => (
        <ScheduleView
          week={days}
          selected={selected}
          lessons={byDay(selected)}
          onSelect={setSelected}
          onOpen={(l) => void navigate({ to: '/lesson/$id', params: { id: l.id } })}
        />
      )}
    </QueryView>
  );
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
            <GroupView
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
