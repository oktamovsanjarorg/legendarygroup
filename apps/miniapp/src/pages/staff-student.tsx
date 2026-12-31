import type { EnrollmentDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import {
  type LeaveInput,
  studentManage,
  useArchiveStudent,
  useEndEnrollment,
  useLeaveStudent,
  useRemoveEnrollment,
} from '../data/staff-student.js';
import { useRecentAbsences } from '../data/staff-profile.js';
import { useStudentCard } from '../data/staff.js';
import { useCardMonths, useCardResults } from '../data/student-card.js';
import { LeaveView } from '../screens/staff/leave.js';
import { RecentAbsences } from '../screens/staff/student-attendance.js';
import { StudentCardView } from '../screens/staff/student-card.js';
import { StudentInfo } from '../screens/staff/student-edit.js';
import type { StudentManageProps } from '../screens/staff/student-manage.js';
import { StudentNumbers, StudentPayments } from '../screens/staff/student-numbers.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';
import { StudentTitulCodes } from './titul-codes.js';
import { StudentHeadBar, useStudentTab } from './staff-student-head.js';

type StudentCard = NonNullable<ReturnType<typeof useStudentCard>['data']>;

const Alert = ({ error }: { error: unknown }) => (
  <p role="alert" className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
    {errorText(error)}
  </p>
);

/** Toʻrtta son va oylar: sonlar «Natijalar» va «Toʻlovlar» boʻlaklari bilan bir xil manbadan. */
function CardNumbers({ id, card }: { id: string; card: StudentCard }) {
  const { permissions } = useMe();
  const navigate = useNavigate();
  const onTab = useStudentTab(id);
  const canBill = permissions.includes('billing.view');
  const results = useCardResults(id);
  const months = useCardMonths(id, canBill);
  const receiptOf = card.paid?.paymentId;
  return (
    <>
      <StudentNumbers
        debt={canBill ? card.hit.debt : null}
        billingPending={card.billingPending}
        results={results}
        onDebt={canBill ? () => onTab('finance') : undefined}
        onAttendance={() => void navigate({ to: '/staff/student/$id/attendance', params: { id } })}
        onResults={permissions.includes('results.view') ? () => onTab('results') : undefined}
      />
      <StudentPayments
        months={months.data ?? []}
        paid={card.paid}
        onMonth={(invoiceId) =>
          void navigate({
            to: '/staff/student/$id/invoice/$invoiceId',
            params: { id, invoiceId },
          })
        }
        onReceipt={
          receiptOf
            ? () => void navigate({ to: '/staff/payments/$id', params: { id: receiptOf } })
            : undefined
        }
      />
    </>
  );
}

/** BR-31a: oxirgi kelmagan darslari va sababi. */
const Absences = ({ id }: { id: string }) => (
  <RecentAbsences items={useRecentAbsences(id).data ?? []} />
);

function useManageLinks(id: string) {
  const navigate = useNavigate();
  return {
    onOpen: (enrollmentId: string) =>
      void navigate({
        to: '/staff/student/$id/enrollment/$enrollmentId',
        params: { id, enrollmentId },
      }),
    onEnroll: () => void navigate({ to: '/staff/student/$id/enroll', params: { id } }),
    onGuardian: (guardianId: string) =>
      void navigate({ to: '/staff/student/$id/guardian/$guardianId', params: { id, guardianId } }),
    onAddGuardian: () => void navigate({ to: '/staff/student/$id/guardian-new', params: { id } }),
  };
}

/** Arxivlash va «Ketdi» (T-530): bitta xato joyi, biri ishlayotganda hammasi band. */
function useStudentExits(id: string) {
  const archive = useArchiveStudent(id);
  const leave = useLeaveStudent(id);
  return {
    archive,
    leave,
    error: archive.error ?? leave.error,
    busy: archive.isPending || leave.isPending,
  };
}

/** MS-05 oʻquvchi kartasi, «Umumiy» (T-552); `student.manage` — guruh, ota-ona va arxiv (T-144). */
export function StaffStudentPage() {
  // Guruh oynasi manzili ham shu kartani chizadi — ikkala manzilda `id` bir xil.
  const { id = '' } = useParams({ strict: false });
  const { permissions } = useMe();
  const today = useClock().today();
  const { archive, leave, error, busy } = useStudentExits(id);
  const canManage = permissions.includes('student.manage');
  const open = useManageLinks(id);
  const manageOf = (d: StudentCard): StudentManageProps => ({
    m: studentManage(d.enrollments, d.archivedAt, today),
    busy,
    ...open,
    today,
    onLeave: (endDate) => leave.mutate({ endDate, reason: 'left', note: null }),
    onArchive: () => archive.mutate('archive'),
    onRestore: () => archive.mutate('restore'),
  });
  return (
    <>
      <ErrorNotice error={error} />
      <StudentHeadBar id={id} tab="overview" />
      <QueryView query={useStudentCard(id)}>
        {(d) => (
          <StudentCardView
            s={d.hit}
            billingPending={d.billingPending}
            guardians={d.guardians}
            numbers={<CardNumbers id={id} card={d} />}
            titul={<StudentTitulCodes id={id} canEdit={canManage && d.archivedAt === null} />}
            absences={<Absences id={id} />}
            info={<StudentInfo s={d.student} />}
            onGuardian={!canManage && d.archivedAt === null ? open.onGuardian : undefined}
            manage={canManage ? manageOf(d) : undefined}
          />
        )}
      </QueryView>
    </>
  );
}

function LeaveForm(props: { card: StudentCard; studentId: string; e: EnrollmentDto }) {
  const { card, studentId, e } = props;
  const navigate = useNavigate();
  const today = useClock().today();
  const [value, setValue] = useState<LeaveInput>({ endDate: today, reason: 'left', note: null });
  const end = useEndEnrollment(e.id);
  const remove = useRemoveEnrollment(e.id);
  const leave = useLeaveStudent(studentId);
  const back = () =>
    void navigate({ to: '/staff/student/$id', params: { id: studentId }, replace: true });
  const current = card.enrollments.filter((x) => x.endReason === null);
  return (
    <>
      {end.isError && <Alert error={end.error} />}
      {remove.isError && <Alert error={remove.error} />}
      {leave.isError && <Alert error={leave.error} />}
      <LeaveView
        student={card.hit.name}
        groups={current.map((x) => ({ id: x.id, name: x.group.name }))}
        enrollmentId={e.id}
        today={today}
        minDate={e.startDate}
        debt={card.hit.debt}
        value={value}
        saving={end.isPending || remove.isPending || leave.isPending}
        onGroup={(enrollmentId) =>
          void navigate({
            to: '/staff/student/$id/leave/$enrollmentId',
            params: { id: studentId, enrollmentId },
            replace: true,
          })
        }
        onChange={setValue}
        onSave={(archive) =>
          archive
            ? leave.mutate(value, { onSuccess: back })
            : end.mutate(value, { onSuccess: back })
        }
        onRemove={() => remove.mutate(undefined, { onSuccess: back })}
      />
    </>
  );
}

/** MS-05a «Ketdi» (T-144). */
export function StaffLeavePage() {
  const { id, enrollmentId } = useParams({ from: '/staff/student/$id/leave/$enrollmentId' });
  const query = useStudentCard(id);
  return (
    <QueryView query={query}>
      {(d) => {
        const e = d.enrollments.find((x) => x.id === enrollmentId);
        if (!e) return <p className="p-4 text-sm text-text-muted">{t.staffLeave.title}</p>;
        return <LeaveForm key={e.id} card={d} studentId={id} e={e} />;
      }}
    </QueryView>
  );
}
