import { miniappMessages as t } from '@lg/i18n';
import { useNavigate } from '@tanstack/react-router';
import { QueryView } from '../data/query-view.js';
import { useCurrentStudent } from '../data/student-panel.js';
import { useStudentGuardians } from '../data/student-profile.js';
import { GuardianRows } from '../screens/student/profile-parts.js';
import { StudentProfileView } from '../screens/student/profile.js';
import { PARENT_SECTION_ID } from '../parent-bar.js';
import { GuardianInviteBlock } from './guardian-invite.js';
import { NOT_LINKED } from './student-panel.js';

/** T-265: «👨‍👩‍👧 Ota-onamni ulash» — ulanganlar roʻyxati va taklif havolasi (T-222). */
function StudentGuardians({ studentId }: { studentId: string }) {
  const guardians = useStudentGuardians(studentId);
  return (
    <GuardianInviteBlock
      studentId={studentId}
      title={t.guardianInvite.studentSection}
      hint={t.guardianInvite.studentHint}
      action={t.studentPanel.linkGuardian}
    >
      {guardians.data && <GuardianRows guardians={guardians.data} />}
    </GuardianInviteBlock>
  );
}

/**
 * M-STU-04 Oʻquvchi profili sahifasi.
 */
export function StudentProfilePage() {
  const navigate = useNavigate();
  const studentQuery = useCurrentStudent();

  return (
    <QueryView query={studentQuery} empty={NOT_LINKED}>
      {(student) =>
        student && (
          <StudentProfileView
            student={student}
            onSettings={() => void navigate({ to: '/settings' })}
            invite={
              <div id={PARENT_SECTION_ID} className="flex flex-col gap-2">
                <StudentGuardians studentId={student.id} />
              </div>
            }
          />
        )
      }
    </QueryView>
  );
}
