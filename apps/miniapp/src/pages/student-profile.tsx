import { miniappMessages as t } from '@lg/i18n';
import { useNavigate } from '@tanstack/react-router';
import { QueryView } from '../data/query-view.js';
import { useCurrentStudent } from '../data/student-panel.js';
import {
  useNotificationPrefs,
  useStudentGuardians,
  useToggleNotificationPref,
} from '../data/student-profile.js';
import { GuardianRows, NotificationPrefsSection } from '../screens/student/profile-parts.js';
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

/** T-265: oʻz bildirishnomalari. Xodim «Oʻquvchi koʻrinishi»da — koʻrsatilmaydi (oʻziniki emas). */
function StudentNotifications() {
  const prefs = useNotificationPrefs(true);
  const toggle = useToggleNotificationPref();
  if (!prefs.data || prefs.data.length === 0) return null;
  return (
    <NotificationPrefsSection
      prefs={prefs.data}
      onToggle={(type, enabled) => toggle.mutate({ type, enabled })}
    />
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
            notifications={<StudentNotifications />}
          />
        )
      }
    </QueryView>
  );
}
