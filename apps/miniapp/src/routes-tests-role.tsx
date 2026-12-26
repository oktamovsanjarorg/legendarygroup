import { family, teacher } from './role-bundles.js';
import { useMe } from './session/session.js';

const StudentOnlineTestsPage = family('StudentOnlineTestsPage');
const StudentAttemptPage = family('StudentAttemptPage');
const TeacherTestsHomePage = teacher('TeacherTestsHomePage');
const TeacherOnlineTestPage = teacher('TeacherOnlineTestPage');

const usePupil = () => ['student', 'guardian'].includes(useMe().activeRole);

export function TestsRoute() {
  return usePupil() ? <StudentOnlineTestsPage /> : <TeacherTestsHomePage />;
}

export function TestAttemptRoute() {
  return usePupil() ? <StudentAttemptPage /> : <TeacherOnlineTestPage />;
}
