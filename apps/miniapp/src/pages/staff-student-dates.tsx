import type { EnrollmentDatesInput, EnrollmentDto } from '@lg/contracts';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useStaffCall } from '../data/staff-call.js';
import {
  atTransfer,
  closedMonthText,
  correctDatesCall,
  datesReady,
  useDatesPreview,
} from '../data/staff-dates.js';
import { useStudentCard } from '../data/staff.js';
import { DatesView } from '../screens/staff/student-dates.js';
import { ErrorNotice, WarnNotice } from './notice.js';
import { WithEnrollment } from './staff-student-enroll.js';

function DatesForm({ e, student }: { e: EnrollmentDto; student: string }) {
  const navigate = useNavigate();
  const today = useClock().today();
  const call = useStaffCall();
  const [value, setValue] = useState<EnrollmentDatesInput>({
    startDate: e.startDate,
    endDate: e.endDate,
  });
  const enrollments = useStudentCard(e.studentId).data?.enrollments;
  const ready = datesReady(e, value);
  // Saqlanayotganda soʻralmaydi; server «hisob oʻzgardi» desa — yangi summa oʻzi keladi
  const preview = useDatesPreview(e.id, value, ready && !call.isPending && !call.isSuccess);
  // Qayta soʻrov ketayotganda eski summa tasdiqlanmasin
  const seen = ready && preview.isSuccess && !preview.isFetching ? preview.data : null;
  const error = ready ? (preview.error ?? call.error) : call.error;
  const closed = closedMonthText(error);
  const back = () =>
    void navigate({
      to: '/staff/student/$id/enrollment/$enrollmentId',
      params: { id: e.studentId, enrollmentId: e.id },
      replace: true,
    });
  return (
    <>
      {closed ? <WarnNotice text={closed} /> : <ErrorNotice error={error} />}
      <DatesView
        student={student}
        group={e.group.name}
        today={today}
        value={value}
        now={{ startDate: e.startDate, endDate: e.endDate }}
        transferred={atTransfer(e, enrollments ?? [])}
        result={seen}
        counting={ready && preview.isFetching}
        saving={call.isPending}
        onChange={(v) => {
          call.reset();
          setValue(v);
        }}
        onSave={() => seen && call.mutate(correctDatesCall(e.id, value, seen), { onSuccess: back })}
      />
    </>
  );
}

/** MS-23b (T-537): `student.manage` — server ham tekshiradi. */
export function StaffDatesPage() {
  const params = useParams({ from: '/staff/student/$id/dates/$enrollmentId' });
  return (
    <WithEnrollment {...params}>
      {(e, student) => <DatesForm e={e} student={student} />}
    </WithEnrollment>
  );
}
