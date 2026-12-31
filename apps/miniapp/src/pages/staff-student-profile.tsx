import type { StudentDetail, StudentGuardian } from '@lg/contracts';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { useStaffCall } from '../data/staff-call.js';
import { shiftPeriod } from '../data/staff-finance.js';
import {
  emptyGuardian,
  guardianBody,
  type GuardianForm,
  studentForm,
  updateStudentBody,
  useAttendanceHistory,
  useGuardianLookup,
  useLessonGrades,
} from '../data/staff-profile.js';
import { useStudentCard } from '../data/staff.js';
import { StudentAttendanceView } from '../screens/staff/student-attendance.js';
import { StudentEditView } from '../screens/staff/student-edit-form.js';
import {
  GuardianEditView,
  GuardianNewView,
  GuardianUnlinkView,
} from '../screens/staff/student-guardian.js';
import { useMe } from '../session/session.js';
import { StudentInviteSheet } from './invite.js';
import { ErrorNotice } from './notice.js';

export function useToStudent() {
  const navigate = useNavigate();
  return (id: string) => void navigate({ to: '/staff/student/$id', params: { id }, replace: true });
}

function StudentEditor({ student }: { student: StudentDetail }) {
  const toStudent = useToStudent();
  const today = useClock().today();
  const call = useStaffCall();
  const unlink = useStaffCall();
  const [form, setForm] = useState(() => studentForm(student));
  const back = () => toStudent(student.id);
  const save = () => {
    const body = updateStudentBody(form, student);
    if (!body) return back();
    call.mutate({ path: `/students/${student.id}`, method: 'PATCH', body }, { onSuccess: back });
  };
  return (
    <>
      <ErrorNotice error={call.error ?? unlink.error} />
      <StudentEditView
        student={student.fullName}
        form={form}
        today={today}
        saving={call.isPending}
        onForm={setForm}
        onSave={save}
        telegram={{
          linked: student.telegramLinked,
          busy: unlink.isPending,
          onUnlink: () => unlink.mutate({ path: `/students/${student.id}/telegram-unlink` }),
        }}
      />
    </>
  );
}

/** MS-23 Ma'lumotlarni tahrirlash (T-152). */
export function StaffStudentEditPage() {
  const { id } = useParams({ from: '/staff/student/$id/edit' });
  return (
    <QueryView query={useStudentCard(id)}>{(d) => <StudentEditor student={d.student} />}</QueryView>
  );
}

export function StaffGuardianNewPage() {
  const { id } = useParams({ from: '/staff/student/$id/guardian-new' });
  const toStudent = useToStudent();
  const call = useStaffCall();
  const card = useStudentCard(id).data;
  const [form, setForm] = useState(emptyGuardian);
  const found = useGuardianLookup(form.phone).data?.guardian ?? null;
  const body = guardianBody(form, found?.fullName ?? null);
  return (
    <>
      <ErrorNotice error={call.error} />
      <GuardianNewView
        student={card?.student.fullName ?? ''}
        form={form}
        found={found}
        saving={call.isPending}
        onForm={setForm}
        onSave={() =>
          call.mutate(
            { path: `/students/${id}/guardians`, body },
            { onSuccess: () => toStudent(id) },
          )
        }
      />
    </>
  );
}

const guardianForm = (g: StudentGuardian): GuardianForm => ({
  phone: g.phone ?? '',
  fullName: g.fullName,
  relation: g.relation,
  isPrimary: g.isPrimary,
  notify: g.notify,
});

function GuardianEditor(p: { studentId: string; student: string; g: StudentGuardian }) {
  const { studentId, g } = p;
  const navigate = useNavigate();
  const canWrite = useMe().permissions.includes('chat.handle');
  const [invite, setInvite] = useState(false);
  const { userId } = g;
  const toStudent = useToStudent();
  const rename = useStaffCall();
  const link = useStaffCall();
  const [form, setForm] = useState(() => guardianForm(g));
  const path = `/students/${studentId}/guardians/${g.guardianId}`;
  const back = () => toStudent(studentId);
  const save = async () => {
    const { relation, isPrimary, notify } = form;
    const fullName = form.fullName.trim();
    try {
      if (fullName !== g.fullName)
        await rename.mutateAsync({
          path: `/guardians/${g.guardianId}`,
          method: 'PATCH',
          body: { fullName },
        });
      await link.mutateAsync({ path, method: 'PATCH', body: { relation, isPrimary, notify } });
      back();
    } catch {
      // Xato matni — pastdagi ErrorNotice (mutation.error).
    }
  };
  return (
    <>
      <ErrorNotice error={rename.error ?? link.error} />
      <GuardianEditView
        student={p.student}
        name={g.fullName}
        linked={g.linked}
        onWrite={
          canWrite && userId
            ? () => void navigate({ to: '/staff/chat/$userId', params: { userId } })
            : undefined
        }
        onInvite={g.linked ? undefined : () => setInvite(true)}
        form={form}
        saving={rename.isPending || link.isPending}
        onForm={setForm}
        onSave={() => void save()}
        onUnlink={() => link.mutate({ path, method: 'DELETE' }, { onSuccess: back })}
      />
      {invite && (
        <StudentInviteSheet id={studentId} name={p.student} onClose={() => setInvite(false)} />
      )}
    </>
  );
}

/** T-234: ustoz — faqat uzish (tahrir — `student.manage`). */
function GuardianUnlinker({ studentId, g }: { studentId: string; g: StudentGuardian }) {
  const toStudent = useToStudent();
  const link = useStaffCall();
  const path = `/students/${studentId}/guardians/${g.guardianId}`;
  return (
    <>
      <ErrorNotice error={link.error} />
      <GuardianUnlinkView
        name={g.fullName}
        phone={g.phone}
        busy={link.isPending}
        onUnlink={() =>
          link.mutate({ path, method: 'DELETE' }, { onSuccess: () => toStudent(studentId) })
        }
      />
    </>
  );
}

export function StaffGuardianEditPage() {
  const { id, guardianId } = useParams({ from: '/staff/student/$id/guardian/$guardianId' });
  const canManage = useMe().permissions.includes('student.manage');
  return (
    <QueryView query={useStudentCard(id)}>
      {(d) => {
        const g = d.student.guardians.find((x) => x.guardianId === guardianId);
        if (!g) return null;
        return canManage ? (
          <GuardianEditor studentId={id} student={d.student.fullName} g={g} />
        ) : (
          <GuardianUnlinker studentId={id} g={g} />
        );
      }}
    </QueryView>
  );
}

export function StaffStudentAttendancePage() {
  const { id } = useParams({ from: '/staff/student/$id/attendance' });
  const today = useClock().today();
  const current = today.slice(0, 7);
  const [period, setPeriod] = useState(current);
  const student = useStudentCard(id).data?.student.fullName ?? '';
  const results = useMe().permissions.includes('results.view');
  const grades = useLessonGrades(id, period, results).data ?? [];
  return (
    <QueryView query={useAttendanceHistory(id, period)}>
      {(items) => (
        <StudentAttendanceView
          student={student}
          today={today}
          period={period}
          current={current}
          items={items}
          grades={grades}
          onStep={(s) => setPeriod((x) => shiftPeriod(x, s))}
        />
      )}
    </QueryView>
  );
}
