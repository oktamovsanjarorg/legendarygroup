import type { StudentListRow } from '@lg/contracts';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { groupTeachers } from '../data/family-lessons.js';
import { QueryView } from '../data/query-view.js';
import { useCurrentStudent, useStudentToday } from '../data/student-panel.js';
import { useStudentGuardians } from '../data/student-profile.js';
import { PARENT_SECTION_ID } from '../parent-bar.js';
import { StudentProfileView } from '../screens/student/profile.js';
import { CenterContactRow } from './center-contact.js';
import { OwnGuardianSheet } from './invite.js';
import { NOT_LINKED } from './student-panel.js';
import { useMe } from '../session/session.js';

function Profile({ student }: { student: StudentListRow }) {
  const navigate = useNavigate();
  const me = useMe();
  const guardians = useStudentGuardians(student.id);
  // Ustoz ismi yaqin darslardan olinadi (bosh sahifa keshi); kelmasa — ismsiz.
  const lessons = useStudentToday(student.id).data?.lessons ?? [];
  const [inviting, setInviting] = useState(false);
  return (
    <>
      <StudentProfileView
        student={student}
        guardians={guardians.data ?? []}
        teachers={groupTeachers(lessons)}
        parentSectionId={PARENT_SECTION_ID}
        onInvite={() => setInviting(true)}
        onGroup={() => void navigate({ to: '/schedule' })}
        onSettings={me.roles.length > 1 ? () => void navigate({ to: '/settings' }) : undefined}
        contact={<CenterContactRow student />}
      />
      {inviting && <OwnGuardianSheet studentId={student.id} onClose={() => setInviting(false)} />}
    </>
  );
}

/** M-STU-04 Oʻquvchi profili sahifasi. */
export function StudentProfilePage() {
  return (
    <QueryView query={useCurrentStudent()} empty={NOT_LINKED}>
      {(student) => student && <Profile student={student} />}
    </QueryView>
  );
}
