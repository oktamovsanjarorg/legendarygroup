import type { GroupDetail } from '@lg/contracts';
import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ListItem, RowButton, Section, ToneIcon, useWide } from '@lg/ui-tg';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { ChartNoAxesColumn } from 'lucide-react';
import { useClock } from '../data/deps.js';
import { groupMonth } from '../data/group-month.js';
import type { GroupTab } from '../data/group-tabs.js';
import { useGroupNumbers, useGroupToday } from '../data/group-today.js';
import { QueryView } from '../data/query-view.js';
import { useGroupMonth } from '../data/staff-attendance.js';
import { useStaffCall } from '../data/staff-call.js';
import { useGroup, useRoster } from '../data/staff-groups.js';
import { useUpcomingLessons } from '../data/staff-org.js';
import { useGroupTags } from '../data/staff-students.js';
import { useTeacherTests } from '../data/teacher-tests.js';
import { GroupDeskView } from '../screens/staff/group-desk.js';
import { GroupView, type GroupViewProps } from '../screens/staff/group-view.js';
import { NewTestButton, TestsBody } from '../screens/teacher/tests-home.js';
import { useMe } from '../session/session.js';
import { useGroupInviteAction } from './group-invite.js';
import { GroupError } from './staff-groups.js';
import { useOpenTest } from './teacher-tests.js';

const c = t.staffGroups;

/** Guruh ichidan ochiladigan sahifalar. */
function useOpen(id: string) {
  const navigate = useNavigate();
  const params = { id };
  return {
    tab: (tab: GroupTab) =>
      void navigate({
        to: '/staff/groups/$id',
        params,
        search: tab === 'students' ? {} : { tab },
        replace: true,
      }),
    edit: () => void navigate({ to: '/staff/groups/$id/edit', params }),
    schedule: () => void navigate({ to: '/staff/groups/$id/schedule', params }),
    teacher: () => void navigate({ to: '/staff/groups/$id/teacher', params }),
    grading: () => void navigate({ to: '/staff/groups/$id/grading', params }),
    attendance: () => void navigate({ to: '/staff/groups/$id/attendance', params }),
    announce: () => void navigate({ to: '/staff/announcements/new', search: { group: id } }),
    journal: () => void navigate({ to: '/results/journal/$groupId', params: { groupId: id } }),
    newTest: () => void navigate({ to: '/tests/new', search: { group: id } }),
    paperScores: () => void navigate({ to: '/staff/groups/$id/tests/new', params }),
    student: (s: string) => void navigate({ to: '/staff/student/$id', params: { id: s } }),
    lesson: (l: string) => void navigate({ to: '/staff/lessons/$id', params: { id: l } }),
    now: (l: string, marking: boolean) =>
      void navigate({
        to: marking ? '/staff/lessons/$id/attendance' : '/staff/lessons/$id',
        params: { id: l },
      }),
  };
}

/** «Testlar» boʻlimi: shu guruh testlari (`test.manage`) va natijalari. */
function GroupTests({ id, canTest }: { id: string; canTest: boolean }) {
  const open = useOpen(id);
  const onOpen = useOpenTest();
  const nowMs = useClock().nowMs();
  const tests = useTeacherTests(id, canTest);
  return (
    <>
      <Section>
        <ListItem
          before={<ToneIcon icon={ChartNoAxesColumn} tone="teal" />}
          title={c.journalRow}
          subtitle={c.journalHint}
          chevron
          onClick={open.journal}
        />
      </Section>
      {canTest && (
        <QueryView query={tests}>
          {(list) => (
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-3 pl-1">
                <h2 className="text-lg font-bold text-text">{c.tabs.tests}</h2>
                <NewTestButton onNew={open.newTest} />
              </div>
              <TestsBody
                tests={list}
                nowMs={nowMs}
                onOpen={onOpen}
                onPaperScores={open.paperScores}
              />
            </div>
          )}
        </QueryView>
      )}
    </>
  );
}

const RosterFailed = ({ error, onRetry }: { error: unknown; onRetry: () => void }) => (
  <Section>
    <ListItem
      title={errorText(error)}
      after={
        <RowButton tone="soft" onClick={onRetry}>
          {t.states.retry}
        </RowButton>
      }
    />
  </Section>
);

/** Kompyuterda — jadvalli koʻrinish (oylik davomati shu yerda), telefonda — avvalgidek. */
function Body(p: GroupViewProps) {
  return useWide() ? <GroupDesk {...p} /> : <GroupView {...p} />;
}

function GroupDesk(p: GroupViewProps) {
  const { permissions } = useMe();
  const today = useClock().today();
  const query = useGroupMonth(
    p.group.id,
    today.slice(0, 7),
    permissions.includes('attendance.mark'),
  );
  const marks = query.data?.groupId === p.group.id ? groupMonth(query.data, today) : undefined;
  return <GroupDeskView {...p} marks={marks} today={today} />;
}

function useGroupPage(id: string) {
  const { permissions } = useMe();
  const can = (p: (typeof permissions)[number]) => permissions.includes(p);
  const group = useGroup(id);
  return {
    can,
    group,
    roster: useRoster(id),
    tags: useGroupTags(id),
    lessons: useUpcomingLessons(id),
    now: useGroupToday(group.data, can('attendance.edit_past')),
    numbers: useGroupNumbers(id),
    invite: useGroupInviteAction(id, group.data?.name ?? ''),
    call: useStaffCall<GroupDetail>(),
  };
}

/** Guruh ichi (MS-12, T-570). Boʻlim manzilda (`?tab=`): «Orqaga» qaytganda oʻsha boʻlim ochiq. */
export function StaffGroupPage() {
  const { id } = useParams({ from: '/staff/groups/$id' });
  const { tab = 'students' } = useSearch({ from: '/staff/groups/$id' });
  const today = useClock().today();
  const open = useOpen(id);
  const { can, group, roster, tags, lessons, now, numbers, invite, call } = useGroupPage(id);
  return (
    <QueryView query={group}>
      {(g) => (
        <>
          <GroupError error={call.error ?? lessons.error} />
          <Body
            group={g}
            today={today}
            tab={tab}
            onTab={open.tab}
            now={now.loading ? 'loading' : now.lesson}
            onNow={open.now}
            numbers={numbers}
            month={capitalize(monthName(today.slice(0, 7)))}
            roster={roster.data?.items}
            failed={
              roster.isError && (
                <RosterFailed error={roster.error} onRetry={() => void roster.refetch()} />
              )
            }
            tags={tags.data}
            lessons={lessons.data ?? []}
            tests={<GroupTests id={id} canTest={can('test.manage')} />}
            canManage={can('group.manage')}
            busy={call.isPending}
            invite={can('student.view') ? invite.action : undefined}
            onAnnounce={can('announcement.send') ? open.announce : undefined}
            onJournal={open.journal}
            onAttendance={can('attendance.edit_past') ? open.attendance : undefined}
            onEdit={open.edit}
            onSchedule={open.schedule}
            onTeacher={open.teacher}
            onGrading={open.grading}
            onEndTeacher={(a) =>
              call.mutate({ path: `/groups/${id}/teachers/${a}/end`, body: { to: today } })
            }
            onStatus={(status) => call.mutate({ path: `/groups/${id}/status`, body: { status } })}
            onStudent={open.student}
            onLesson={open.lesson}
          />
          {invite.sheet}
        </>
      )}
    </QueryView>
  );
}
