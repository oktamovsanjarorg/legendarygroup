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
import { GroupFormView, GroupScheduleView } from '../screens/staff/group-forms.js';
import { GroupTeacherView } from '../screens/staff/group-teacher.js';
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

/** Avvalgi filiallar va kursning fani: fan alohida soʻralmaydi (shu kursdagi guruhdan yoki kurs nomi). */
function useLabels() {
  const all = useGroups('all').data ?? [];
  return {
    places: knownLabels(all, 'place'),
    subjectOf: (courseId: string | null, course: string | undefined) =>
      all.find((g) => g.course.id === courseId && g.subject)?.subject ?? course ?? '',
  };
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
            today={today}
            form={form}
            places={labels.places}
            courses={list}
            rooms={rooms.data ?? []}
            teachers={(teachers.data ?? []).map((x) => ({ id: x.id, name: x.fullName }))}
            saving={call.isPending}
            onForm={setForm}
            onSave={() =>
              call.mutate(
                {
                  path: '/groups',
                  body: createGroupBody({
                    ...form,
                    subject: labels.subjectOf(
                      form.courseId,
                      list.find((x) => x.id === form.courseId)?.name,
                    ),
                  }),
                },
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
  const today = useClock().today();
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
        today={today}
        form={form}
        places={labels.places}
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
            groupName={g.name}
            today={today}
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

/** Har ustoz nechta guruhning asosiy ustozi. */
const groupsOf = (groups: readonly { mainTeacher: { id: string } | null }[], teacherId: string) =>
  groups.filter((g) => g.mainTeacher?.id === teacherId).length;

export function StaffGroupTeacherPage() {
  const { id } = useParams({ from: '/staff/groups/$id/teacher' });
  const toGroup = useToGroup();
  const today = useClock().today();
  const teachers = useTeachers();
  const current = useGroups('current').data ?? [];
  const call = useStaffCall<GroupDetail>();
  return (
    <QueryView query={useGroup(id)}>
      {(g) => (
        <>
          <GroupError error={call.error ?? teachers.error} />
          <GroupTeacherView
            groupName={g.name}
            teachers={(teachers.data ?? []).map((x) => ({
              id: x.id,
              name: x.fullName,
              groups: groupsOf(current, x.id),
            }))}
            mainTeacherId={g.mainTeacher?.id ?? null}
            assistants={g.teachers.filter(
              (x) => x.role === 'assistant' && (x.to === null || x.to >= today),
            )}
            from={later(today, g.startDate)}
            today={today}
            saving={call.isPending}
            onSave={(body) =>
              call.mutate(
                { path: `/groups/${id}/teachers`, body },
                { onSuccess: () => toGroup(id) },
              )
            }
            onEndAssistant={(a) =>
              call.mutate({ path: `/groups/${id}/teachers/${a}/end`, body: { to: today } })
            }
          />
        </>
      )}
    </QueryView>
  );
}
