import { miniappMessages as t } from '@lg/i18n';
import type { ChildTab } from '@lg/ui-tg';
import { useAbsenceDays, useSendAbsence } from '../data/absence.js';
import { useClock } from '../data/deps.js';
import { useChildren } from '../data/guardian.js';
import { QueryView } from '../data/query-view.js';
import { useSelectedChild } from '../data/selected-child.js';
import { useCurrentStudent } from '../data/student-panel.js';
import { AbsenceView } from '../screens/guardian/absence.js';
import { ErrorNotice } from './notice.js';
import { NOT_LINKED } from './student-panel.js';

interface FormProps {
  studentId: string;
  self?: boolean;
  childTabs?: readonly ChildTab[];
  onSelect?: (id: string) => void;
}

function AbsenceForStudent({ studentId, ...rest }: FormProps) {
  const today = useClock().today();
  const days = useAbsenceDays(studentId);
  const send = useSendAbsence(studentId);
  return (
    <QueryView query={days}>
      {(items) => (
        <>
          {send.isError && <ErrorNotice error={send.error} />}
          <AbsenceView
            {...rest}
            today={today}
            days={items}
            selected={studentId}
            sending={send.isPending}
            sent={send.isSuccess ? send.variables : undefined}
            onSend={(v) => send.mutate(v)}
            onAgain={() => send.reset()}
          />
        </>
      )}
    </QueryView>
  );
}

/** MG-08 «Darsga kelolmaydi» — ota-ona, tanlangan farzand uchun (FR-ATT-7). */
export function GuardianAbsencePage() {
  const children = useChildren();
  const [childId, setChildId] = useSelectedChild(children.data?.map((c) => c.id) ?? []);
  return (
    <QueryView query={children} empty={{ when: (c) => c.length === 0, title: t.childHome.empty }}>
      {(list) =>
        childId && (
          <AbsenceForStudent
            key={childId}
            studentId={childId}
            childTabs={list.map((c) => ({ id: c.id, name: c.fullName }))}
            onSelect={setChildId}
          />
        )
      }
    </QueryView>
  );
}

/** M-STU-09 «Darsga kelolmayman» — oʻquvchining oʻzi. */
export function StudentAbsencePage() {
  const student = useCurrentStudent();
  return (
    <QueryView query={student} empty={NOT_LINKED}>
      {(s) => s && <AbsenceForStudent studentId={s.id} self />}
    </QueryView>
  );
}
