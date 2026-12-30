import { errorText } from '@lg/ui-core';
import { miniappMessages as t } from '@lg/i18n';
import { ErrorState, ListItem, Section } from '@lg/ui-tg';
import { useState } from 'react';
import { useStudentCounts } from '../data/staff-students.js';
import { type RosterStudent, rosterView } from '../data/student-roster.js';
import { useRosterFilters, useStudentRoster } from '../data/use-student-roster.js';
import { StudentListView, type StudentListViewProps } from '../screens/staff/student-list.js';
import { StudentInviteSheet } from './invite.js';

type Roster = ReturnType<typeof useStudentRoster>;

function debtsOf({ debts, canBill }: Roster): StudentListViewProps['debts'] {
  if (!canBill) return 'denied';
  return debts.data ?? (debts.isError ? 'failed' : 'loading');
}

/** Roʻyxat oʻrnida: xato (qayta urinish bilan) yoki internet yoʻq. */
function failedOf({ students }: Roster) {
  if (students.data) return undefined;
  if (students.isError)
    return (
      <ErrorState message={errorText(students.error)} onRetry={() => void students.refetch()} />
    );
  if (!students.isPaused) return undefined;
  return (
    <Section>
      <ListItem title={t.students.offline} />
    </Section>
  );
}

/**
 * MS-04 «Oʻquvchilar» (T-177, T-566): hamma oʻquvchi bitta roʻyxatda. MS-07 «Kimdan toʻlov?» ham shu
 * roʻyxat — «Yangi» va «Ulash»siz.
 */
export function StudentListScreen(p: {
  title?: string;
  currentId?: string | undefined;
  onOpen: (s: RosterStudent) => void;
  onNew?: (() => void) | undefined;
  /** «Ulash» tugmasi boʻlsin. */
  invite?: boolean;
}) {
  const [filters, setFilters] = useRosterFilters();
  const [invited, setInvited] = useState<RosterStudent | null>(null);
  const roster = useStudentRoster(filters);
  const { counts, found } = useStudentCounts(filters.q);
  const { students, debts, byPhone, fans } = roster;
  const view =
    students.data &&
    rosterView({ students: students.data, debts: debts.data, byPhone, fans }, filters);
  const other = filters.archived ? counts?.active : counts?.archived;
  return (
    <>
      <StudentListView
        title={p.title}
        filters={filters}
        view={view}
        failed={failedOf(roster)}
        fans={fans}
        debts={debtsOf(roster)}
        onDebts={() => void debts.refetch()}
        absent={roster.absent}
        counts={counts}
        elsewhere={found ? (other ?? 0) : 0}
        refreshing={students.isPlaceholderData}
        currentId={p.currentId}
        onFilters={setFilters}
        onOpen={p.onOpen}
        onNew={p.onNew}
        onInvite={p.invite ? setInvited : undefined}
      />
      {invited && (
        <StudentInviteSheet id={invited.id} name={invited.name} onClose={() => setInvited(null)} />
      )}
    </>
  );
}
