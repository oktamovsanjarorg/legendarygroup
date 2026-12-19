import type { StaffViewKind, StudentListRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ActionSheet, ErrorState } from '@lg/ui-tg';
import { useState } from 'react';
import { useOpenView, useViewCandidates } from '../data/staff-view.js';
import { StudentViewPicker } from '../screens/staff/student-view.js';
import { enterViewSession } from '../session/staff-view.js';

/**
 * Ega/admin o'quvchi yoki ota-ona ilovasini AYNAN ular ko'radigandek ochadi (Sanjar, 2026-12-18):
 * server o'sha foydalanuvchi nomidan qisqa muddatli faqat-o'qish tokeni beradi, ilova shu token
 * bilan qayta ochiladi.
 */
export function StaffViewPage() {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<StudentListRow | null>(null);
  const list = useViewCandidates(q);
  const open = useOpenView();
  const go = (view: StaffViewKind) => {
    if (!picked) return;
    const studentId = picked.id;
    setPicked(null);
    open.mutate({ studentId, view }, { onSuccess: enterViewSession });
  };
  const actions = [
    { label: t.staffView.asStudent, onSelect: () => go('student') },
    { label: t.staffView.asGuardian, onSelect: () => go('guardian') },
  ];
  return (
    <>
      {open.isError && <ErrorState message={errorText(open.error)} onRetry={() => open.reset()} />}
      <StudentViewPicker q={q} onQuery={setQ} rows={list.data} onPick={setPicked} />
      <ActionSheet
        open={picked !== null}
        title={picked?.fullName ?? ''}
        actions={actions}
        cancelLabel={t.attendance.cancel}
        onClose={() => setPicked(null)}
      />
    </>
  );
}
