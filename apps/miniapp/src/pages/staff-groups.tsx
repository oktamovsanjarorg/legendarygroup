import type { GroupDetail } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useWide } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { groupTones } from '../data/group-tones.js';
import { QueryView } from '../data/query-view.js';
import { useStaffCall } from '../data/staff-call.js';
import {
  conflictText,
  createGroupBody,
  emptyGroup,
  groupForm,
  knownLabels,
  matches,
  updateGroupBody,
  useGroup,
  useGroupCounts,
  useTeachers,
} from '../data/staff-groups.js';
import { useCourses, useGroups, useRooms } from '../data/staff-org.js';
import {
  GroupFormView,
  GroupScheduleView,
  GroupTeacherView,
} from '../screens/staff/group-forms.js';
import { type GroupsFilter, GroupsView } from '../screens/staff/groups.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

const c = t.staffGroups;

/** Jadval to'qnashuvi — qaysi guruh bilan; boshqa xato — umumiy matn. */
export const GroupError = ({ error }: { error: unknown }) => {
  const text = conflictText(error);
  return text ? (
    <p role="alert" className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
      {text}
    </p>
  ) : (
    <ErrorNotice error={error} />
  );
};

function useLabels() {
  const all = useGroups('all').data ?? [];
  return { place: knownLabels(all, 'place'), subject: knownLabels(all, 'subject') };
}

/** Saqlangach — oʻzgartirish boshlangan «Sozlash» boʻlimiga. */
function useToGroup() {
  const navigate = useNavigate();
  return (id: string) =>
    void navigate({
      to: '/staff/groups/$id',
      params: { id },
      search: { tab: 'setup' },
      replace: true,
    });
}

const later = (a: string, b: string) => (a > b ? a : b);

/** MS-12 Guruhlar (T-136, T-570). */
export function StaffGroupsPage() {
  const navigate = useNavigate();
  const canManage = useMe().permissions.includes('group.manage');
  // Kompyuterda oʻngda ochiq guruh (`/staff/groups/$id…`).
  const { id: openId } = useParams({ strict: false });
  const [filter, setFilter] = useState<GroupsFilter>('current');
  const [q, setQ] = useState('');
  const counts = useGroupCounts();
  const lists = { current: useGroups('current'), finished: useGroups('finished') };
  const found = (f: GroupsFilter) => (lists[f].data ?? []).filter((g) => matches(g, q)).length;
  const wide = useWide();
  return (
    <QueryView query={lists[filter]}>
      {(items) => (
        <GroupsView
          table={wide}
          items={items.filter((g) => matches(g, q))}
          tabCounts={{ current: found('current'), finished: found('finished') }}
          counts={counts.data?.counts ?? {}}
          tones={groupTones(items.filter((g) => g.status !== 'forming'))}
          filter={filter}
          query={q}
          canManage={canManage}
          openId={openId}
          onFilter={setFilter}
          onQuery={setQ}
          onOpen={(id, setup) =>
            void navigate({
              to: '/staff/groups/$id',
              params: { id },
              search: setup ? { tab: 'setup' } : {},
            })
          }
          onAdd={() => void navigate({ to: '/staff/groups/new' })}
        />
      )}
    </QueryView>
  );
}

export function StaffGroupNewPage() {
  const toGroup = useToGroup();
  const today = useClock().today();
  const courses = useCourses();
  const rooms = useRooms();
  const teachers = useTeachers();
  const labels = useLabels();
  const call = useStaffCall<GroupDetail>();
  const [form, setForm] = useState(() => emptyGroup(today));
  return (
    <QueryView query={courses}>
      {(list) => (
        <>
          <GroupError error={call.error ?? rooms.error ?? teachers.error} />
          <GroupFormView
            title={c.add}
            mode="create"
            startLocked={false}
            form={form}
            labels={labels}
            courses={list}
            rooms={rooms.data ?? []}
            teachers={(teachers.data ?? []).map((x) => ({ id: x.id, name: x.fullName }))}
            saving={call.isPending}
            onForm={setForm}
            onSave={() =>
              call.mutate(
                { path: '/groups', body: createGroupBody(form) },
                { onSuccess: (g) => toGroup(g.id) },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}

function GroupEditor({ group }: { group: GroupDetail }) {
  const toGroup = useToGroup();
  const rooms = useRooms();
  const labels = useLabels();
  const call = useStaffCall<GroupDetail>();
  const [form, setForm] = useState(() => groupForm(group));
  const save = () => {
    const body = updateGroupBody(form, group);
    if (!body) return toGroup(group.id);
    call.mutate(
      { path: `/groups/${group.id}`, method: 'PATCH', body },
      { onSuccess: () => toGroup(group.id) },
    );
  };
  return (
    <>
      <GroupError error={call.error ?? rooms.error} />
      <GroupFormView
        title={group.name}
        mode="edit"
        startLocked={group.status !== 'forming'}
        form={form}
        labels={labels}
        courses={[]}
        rooms={rooms.data ?? []}
        teachers={[]}
        saving={call.isPending}
        onForm={setForm}
        onSave={save}
      />
    </>
  );
}

export function StaffGroupEditPage() {
  const { id } = useParams({ from: '/staff/groups/$id/edit' });
  return <QueryView query={useGroup(id)}>{(g) => <GroupEditor group={g} />}</QueryView>;
}

export function StaffGroupSchedulePage() {
  const { id } = useParams({ from: '/staff/groups/$id/schedule' });
  const toGroup = useToGroup();
  const today = useClock().today();
  const courses = useCourses();
  const call = useStaffCall<GroupDetail>();
  return (
    <QueryView query={useGroup(id)}>
      {(g) => (
        <>
          <GroupError error={call.error} />
          <GroupScheduleView
            initial={g.slots.map(({ weekday, startTime, endTime }) => ({
              weekday,
              startTime,
              endTime,
            }))}
            from={later(today, g.startDate)}
            durationMin={courses.data?.find((x) => x.id === g.course.id)?.lessonDurationMin ?? 90}
            saving={call.isPending}
            onSave={(from, slots) =>
              call.mutate(
                { path: `/groups/${id}/schedule`, method: 'PUT', body: { from, slots } },
                { onSuccess: () => toGroup(id) },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}

export function StaffGroupTeacherPage() {
  const { id } = useParams({ from: '/staff/groups/$id/teacher' });
  const toGroup = useToGroup();
  const today = useClock().today();
  const group = useGroup(id);
  const call = useStaffCall<GroupDetail>();
  return (
    <QueryView query={useTeachers()}>
      {(list) => (
        <>
          <GroupError error={call.error ?? group.error} />
          <GroupTeacherView
            teachers={list.map((x) => ({ id: x.id, name: x.fullName }))}
            from={later(today, group.data?.startDate ?? today)}
            saving={call.isPending}
            onSave={(body) =>
              call.mutate(
                { path: `/groups/${id}/teachers`, body },
                { onSuccess: () => toGroup(id) },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}
