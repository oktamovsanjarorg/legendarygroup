import { ApiError } from '@lg/ui-core';
import { useState } from 'react';
import { useCurrentStudent } from '../data/student-panel.js';
import { ResultsLockedView } from '../screens/student/parent-link.js';
import { OwnGuardianSheet } from './invite.js';

/** Server natijani BR-52 boʻyicha bermadi. */
export const isParentRequired = (e: unknown): boolean =>
  e instanceof ApiError && e.code === 'PARENT_REQUIRED';

/** BR-52: natija oʻrnida — ota-onani shu yerning oʻzidan ulash va «Tekshirish». */
export function ResultsLocked({ studentId }: { studentId: string }) {
  const student = useCurrentStudent();
  const [inviting, setInviting] = useState(false);
  const [checked, setChecked] = useState(false);
  return (
    <>
      <ResultsLockedView
        notYet={checked && !student.isFetching}
        onInvite={() => setInviting(true)}
        onCheck={() => {
          setChecked(true);
          void student.refetch();
        }}
      />
      {inviting && <OwnGuardianSheet studentId={studentId} onClose={() => setInviting(false)} />}
    </>
  );
}
