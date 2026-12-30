import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ListItem, RowButton, Section } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { type TeacherStudent, useTeacherStudents } from '../data/teacher-students.js';
import { TeacherStudentsView } from '../screens/teacher/students.js';
import { StudentInviteSheet } from './invite.js';

const s = t.teacherStudents;

const InviteButton = (p: { name: string; onClick: () => void }) => (
  <RowButton tone="soft" label={s.inviteLabel.replace('{name}', p.name)} onClick={p.onClick}>
    {s.invite}
  </RowButton>
);

/** MT-04 Oʻquvchilar (T-557): avval guruhlar koʻrinadi, oʻquvchilar roʻyxati ortidan keladi. */
export function TeacherStudentsPage() {
  const navigate = useNavigate();
  const today = useClock().today();
  // Kompyuterda oʻngda ochiq oʻquvchi (`/group/$groupId/student/$id`).
  const { id: openId } = useParams({ strict: false });
  const { groups, rows, students, list } = useTeacherStudents();
  const [invited, setInvited] = useState<TeacherStudent | null>(null);
  return (
    <QueryView
      query={groups}
      empty={{ when: (g) => g.length === 0, title: t.groups.empty, hint: t.groups.emptyHint }}
    >
      {() => (
        <>
          <TeacherStudentsView
            today={today}
            groups={rows}
            students={list}
            openId={openId}
            failed={
              students.isError && !students.data ? (
                <Section title={s.title}>
                  <ListItem
                    title={errorText(students.error)}
                    after={
                      <RowButton tone="soft" onClick={() => void students.refetch()}>
                        {t.states.retry}
                      </RowButton>
                    }
                  />
                </Section>
              ) : students.isPending && students.isPaused ? (
                <Section title={s.title}>
                  <ListItem title={s.offline} />
                </Section>
              ) : undefined
            }
            onGroup={(id) => void navigate({ to: '/group/$id', params: { id } })}
            onStudent={(id, groupId) =>
              void navigate({ to: '/group/$groupId/student/$id', params: { groupId, id } })
            }
            invite={(x) => <InviteButton name={x.name} onClick={() => setInvited(x)} />}
          />
          {invited && (
            <StudentInviteSheet
              id={invited.id}
              name={invited.name}
              onClose={() => setInvited(null)}
            />
          )}
        </>
      )}
    </QueryView>
  );
}
