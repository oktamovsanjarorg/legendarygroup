import { ApiError, errorText } from '@lg/ui-core';
import { useState } from 'react';
import { useGuardianInvite } from '../data/guardian-invite.js';
import { useCurrentStudent } from '../data/student-panel.js';
import { ResultsLockedView } from '../screens/student/parent-link.js';

/** Server natijani BR-52 boʻyicha bermadi. */
export const isParentRequired = (e: unknown): boolean =>
  e instanceof ApiError && e.code === 'PARENT_REQUIRED';

/** BR-52: natija oʻrnida — ota-onani shu yerning oʻzidan ulash va «Tekshirish». */
export function ResultsLocked({ studentId }: { studentId: string }) {
  const student = useCurrentStudent();
  const invite = useGuardianInvite(studentId);
  const [checked, setChecked] = useState(false);
  return (
    <ResultsLockedView
      busy={invite.isPending}
      url={invite.data?.url ?? null}
      error={invite.isError ? errorText(invite.error) : null}
      notYet={checked && !student.isFetching}
      onInvite={() => invite.mutate()}
      onCheck={() => {
        setChecked(true);
        void student.refetch();
      }}
    />
  );
}
