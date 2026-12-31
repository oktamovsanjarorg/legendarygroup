import type { OralCheckDetail } from '@lg/contracts';
import { errorText } from '@lg/ui-core';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useClock } from '../data/deps.js';
import {
  type OralRoster,
  useDeleteOral,
  useOralCheck,
  useOralChecks,
  useOralRoster,
  useSaveOral,
} from '../data/oral.js';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroup } from '../data/teacher.js';
import { type OralDraft, OralFormView, OralListView } from '../screens/teacher/oral.js';
import { useMe } from '../session/session.js';
import { useOnline } from '../use-online.js';

const rowsOf = (roster: OralRoster['roster']) =>
  roster.map((r) => ({
    studentId: r.studentId,
    fullName: r.fullName,
    passed: r.passed,
    note: r.note ?? '',
  }));

function useGroupName(groupId: string) {
  const me = useMe();
  return useTeacherGroup(groupId, me.id).data?.group.name ?? '';
}

/** MT-15 Savol-javoblar (T-319): guruh ro'yxati, yangi qo'shish. */
export function TeacherOralListPage() {
  const { id } = useParams({ from: '/group/$id/oral' });
  const navigate = useNavigate();
  const online = useOnline();
  const groupName = useGroupName(id);
  return (
    <QueryView query={useOralChecks(id)}>
      {(d) => (
        <OralListView
          groupName={groupName}
          items={d.items}
          canCreate={online}
          onCreate={() => void navigate({ to: '/group/$id/oral/new', params: { id } })}
          onOpen={(x) =>
            void navigate({ to: '/group/$id/oral/$oralId', params: { id, oralId: x.id } })
          }
        />
      )}
    </QueryView>
  );
}

function SaveError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
      {errorText(error)}
    </p>
  );
}

/** MT-16 Yangi savol-javob: bugungi sana, guruh ro'yxati (BR-48). */
export function TeacherOralNewPage() {
  const { id } = useParams({ from: '/group/$id/oral/new' });
  const navigate = useNavigate();
  const today = useClock().today();
  const groupName = useGroupName(id);
  const save = useSaveOral();
  const onSave = (d: OralDraft) =>
    save.mutate(
      { groupId: id, ...d },
      { onSuccess: () => void navigate({ to: '/group/$id/oral', params: { id }, replace: true }) },
    );
  return (
    <QueryView query={useOralRoster(id, today)}>
      {(r) => (
        <>
          <SaveError error={save.error} />
          <OralFormView
            groupName={groupName}
            today={today}
            initial={{ topic: '', date: today }}
            roster={rowsOf(r.roster)}
            editable={r.editable}
            saving={save.isPending}
            onSave={onSave}
          />
        </>
      )}
    </QueryView>
  );
}

/** MT-16 Saqlangan savol-javobni tahrirlash yoki o'chirish (3 kun ichida, BR-48). */
export function TeacherOralEditPage() {
  const { id, oralId } = useParams({ from: '/group/$id/oral/$oralId' });
  const navigate = useNavigate();
  const today = useClock().today();
  const save = useSaveOral(oralId);
  const del = useDeleteOral(oralId);
  const back = () => void navigate({ to: '/group/$id/oral', params: { id }, replace: true });
  return (
    <QueryView query={useOralCheck(oralId)}>
      {(c: OralCheckDetail) => (
        <>
          <SaveError error={save.error ?? del.error} />
          <OralFormView
            key={c.id}
            groupName={c.groupName}
            today={today}
            initial={{ topic: c.topic, date: c.date }}
            roster={rowsOf(c.roster)}
            editable={c.editable}
            saving={save.isPending || del.isPending}
            onSave={(d) => save.mutate({ groupId: id, ...d }, { onSuccess: back })}
            onDelete={() => del.mutate(undefined, { onSuccess: back })}
          />
        </>
      )}
    </QueryView>
  );
}
