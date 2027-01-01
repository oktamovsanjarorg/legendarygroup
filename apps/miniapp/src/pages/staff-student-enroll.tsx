import type { EnrollmentDto } from '@lg/contracts';
import { BottomSheet } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useClock } from '../data/deps.js';
import { useFreezePreview, useTransferPreview } from '../data/enrollment-preview.js';
import { useFirstMonth } from '../data/first-month.js';
import { QueryView } from '../data/query-view.js';
import { useStaffCall } from '../data/staff-call.js';
import { enrollmentOf } from '../data/staff-new.js';
import { scheduleText } from '../data/staff-groups.js';
import { useGroups } from '../data/staff-org.js';
import { useDiscountPreview } from '../data/staff-payments.js';
import { useStudentCard } from '../data/staff.js';
import { addDays } from '../data/time.js';
import { useTitulCode } from '../data/titul-code.js';
import { type EnrollForm, EnrollView } from '../screens/staff/enroll-form.js';
import { EnrollmentView } from '../screens/staff/student-enroll.js';
import { type FreezeRange, FreezeView } from '../screens/staff/student-freeze.js';
import { type TransferChoice, TransferView } from '../screens/staff/student-transfer.js';
import { useCloseBack } from '../history-back.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';
import { StaffStudentPage } from './staff-student.js';
import { useToStudent } from './staff-student-profile.js';

/** Bitta a'zolik (kartochka ma'lumotidan). */
export function WithEnrollment(p: {
  id: string;
  enrollmentId: string;
  children: (e: EnrollmentDto, student: string) => ReactNode;
}) {
  return (
    <QueryView query={useStudentCard(p.id)}>
      {(d) => {
        const e = d.enrollments.find((x) => x.id === p.enrollmentId);
        return e ? p.children(e, d.student.fullName) : null;
      }}
    </QueryView>
  );
}

/** Chegirmadan keyingi oylik; `discount.grant`siz chegirmali narx koʻrsatilmaydi. */
function useMonthly(e: EnrollmentDto, plain: string | undefined): bigint | undefined {
  const allowed = useMe().permissions.includes('discount.grant');
  const preview = useDiscountPreview(e.id, e.discountPercent ?? 0, allowed);
  const value = allowed ? preview.data?.after : e.discountPercent ? undefined : plain;
  return value === undefined ? undefined : BigInt(value);
}

/** Oyna ichi: guruh maʼlumoti va chegirmadan keyingi oylik — server hisobidan. */
function EnrollmentSheet(p: { e: EnrollmentDto; studentId: string }) {
  const { e } = p;
  const params = { id: p.studentId, enrollmentId: e.id };
  const navigate = useNavigate();
  const today = useClock().today();
  const { permissions } = useMe();
  const call = useStaffCall();
  const group = useGroups().data?.find((g) => g.id === e.group.id);
  const canDiscount = permissions.includes('discount.grant');
  const price = useMonthly(e, group?.monthlyPrice);
  const base = `/enrollments/${e.id}/freezes`;
  return (
    <>
      <ErrorNotice error={call.error} />
      <EnrollmentView
        e={e}
        today={today}
        info={[group?.mainTeacher?.fullName, scheduleText(group?.slots ?? [])]
          .filter(Boolean)
          .join(' · ')}
        monthly={price}
        canManage={permissions.includes('student.manage')}
        busy={call.isPending}
        onDates={() => void navigate({ to: '/staff/student/$id/dates/$enrollmentId', params })}
        onTransfer={() =>
          void navigate({ to: '/staff/student/$id/transfer/$enrollmentId', params })
        }
        onFreeze={() => void navigate({ to: '/staff/student/$id/freeze/$enrollmentId', params })}
        onLeave={() => void navigate({ to: '/staff/student/$id/leave/$enrollmentId', params })}
        onDiscount={
          canDiscount
            ? () => void navigate({ to: '/staff/student/$id/discount/$enrollmentId', params })
            : undefined
        }
        onFreezeEnd={(f) =>
          call.mutate({ path: `${base}/${f}/end`, body: { to: addDays(today, -1) } })
        }
        onFreezeCancel={(f) => call.mutate({ path: `${base}/${f}`, method: 'DELETE' })}
      />
    </>
  );
}

/**
 * MS-23a Guruhi bosilganda: oʻquvchi kartasi ustida pastdan oyna. Manzil oʻzgarmagan — eski
 * havolalar va ichki sahifalardan qaytish shu yerni ochadi.
 */
export function StaffEnrollmentPage() {
  const params = useParams({ from: '/staff/student/$id/enrollment/$enrollmentId' });
  const navigate = useNavigate();
  const close = useCloseBack(
    () => void navigate({ to: '/staff/student/$id', params: { id: params.id }, replace: true }),
  );
  const e = useStudentCard(params.id).data?.enrollments.find((x) => x.id === params.enrollmentId);
  return (
    <>
      <StaffStudentPage />
      {e && (
        <BottomSheet cards label={e.group.name} onClose={close}>
          <EnrollmentSheet e={e} studentId={params.id} />
        </BottomSheet>
      )}
    </>
  );
}

export function StaffEnrollPage() {
  const { id } = useParams({ from: '/staff/student/$id/enroll' });
  const toStudent = useToStudent();
  const today = useClock().today();
  const card = useStudentCard(id);
  const call = useStaffCall();
  const [form, setForm] = useState<EnrollForm>({ groupId: '', startDate: today });
  const month = useFirstMonth(form.groupId, form.startDate);
  const titul = useTitulCode(form.groupId, id);
  const extra = { firstMonthFull: month.firstMonthFull, teacherCode: titul.teacherCode };
  const taken = new Set(
    (card.data?.enrollments ?? []).filter((e) => e.endReason === null).map((e) => e.group.id),
  );
  return (
    <QueryView query={useGroups()}>
      {(groups) => (
        <>
          <ErrorNotice error={call.error ?? card.error ?? month.error} />
          <EnrollView
            student={card.data?.student.fullName ?? ''}
            groups={groups.filter((g) => !taken.has(g.id))}
            form={form}
            onForm={setForm}
            firstMonth={month.view}
            titul={titul}
            today={today}
            saving={call.isPending || month.loading}
            onSave={() =>
              call.mutate(
                {
                  path: '/enrollments',
                  body: { studentId: id, ...enrollmentOf(form, extra) },
                },
                { onSuccess: () => toStudent(id) },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}

function Transfer(p: { e: EnrollmentDto; student: string; studentId: string }) {
  const { e } = p;
  const toStudent = useToStudent();
  const today = useClock().today();
  const call = useStaffCall();
  const [choice, setChoice] = useState<TransferChoice>({ toGroupId: null, date: today });
  const preview = useTransferPreview(e.id, choice.toGroupId, choice.date);
  return (
    <QueryView query={useGroups()}>
      {(list) => (
        <>
          <ErrorNotice error={call.error ?? preview.error} />
          <TransferView
            student={p.student}
            fromGroup={e.group.name}
            minDate={e.startDate}
            today={today}
            groups={list.filter((g) => g.id !== e.group.id)}
            choice={choice}
            preview={preview.data}
            onChoice={setChoice}
            saving={call.isPending}
            onSave={(body) =>
              call.mutate(
                { path: `/enrollments/${e.id}/transfer`, body },
                { onSuccess: () => toStudent(p.studentId) },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}

export function StaffTransferPage() {
  const params = useParams({ from: '/staff/student/$id/transfer/$enrollmentId' });
  return (
    <WithEnrollment {...params}>
      {(e, student) => <Transfer e={e} student={student} studentId={params.id} />}
    </WithEnrollment>
  );
}

function Freeze(p: { e: EnrollmentDto; student: string; onDone: () => void }) {
  const { e } = p;
  const today = useClock().today();
  const call = useStaffCall();
  const [range, setRange] = useState<FreezeRange>({
    from: today > e.startDate ? today : e.startDate,
    to: '',
  });
  const preview = useFreezePreview(e.id, range.from, range.to);
  // Yopilgan oyga muzlatish yozilmaydi (BR-9) — kalendarda ham tanlanmaydi
  const monthStart = `${today.slice(0, 7)}-01`;
  return (
    <>
      <ErrorNotice error={call.error ?? preview.error} />
      <FreezeView
        student={p.student}
        group={e.group.name}
        minDate={e.startDate > monthStart ? e.startDate : monthStart}
        today={today}
        range={range}
        preview={preview.data}
        onRange={setRange}
        saving={call.isPending}
        onSave={(body) =>
          call.mutate({ path: `/enrollments/${e.id}/freezes`, body }, { onSuccess: p.onDone })
        }
      />
    </>
  );
}

export function StaffFreezePage() {
  const params = useParams({ from: '/staff/student/$id/freeze/$enrollmentId' });
  const navigate = useNavigate();
  const back = () =>
    void navigate({ to: '/staff/student/$id/enrollment/$enrollmentId', params, replace: true });
  return (
    <WithEnrollment {...params}>
      {(e, student) => <Freeze e={e} student={student} onDone={back} />}
    </WithEnrollment>
  );
}
