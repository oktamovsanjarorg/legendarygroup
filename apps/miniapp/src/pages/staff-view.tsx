import type { StaffViewKind } from '@lg/contracts';
import { errorText } from '@lg/ui-core';
import { ErrorState } from '@lg/ui-tg';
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
  const [kind, setKind] = useState<StaffViewKind>('student');
  const list = useViewCandidates(q);
  const open = useOpenView();
  return (
    <>
      {open.isError && <ErrorState message={errorText(open.error)} onRetry={() => open.reset()} />}
      <StudentViewPicker
        q={q}
        onQuery={setQ}
        kind={kind}
        onKind={setKind}
        rows={list.data}
        onPick={(s) => {
          if (!open.isPending)
            open.mutate({ studentId: s.id, view: kind }, { onSuccess: enterViewSession });
        }}
      />
    </>
  );
}
