import { createMemoryHistory, createRoute, createRouter } from '@tanstack/react-router';
import { ForbiddenPage } from './layout.js';
import { root } from './route-root.js';
import { resultsRoutes } from './routes-results.js';
import { studentTestRoutes } from './routes-tests.js';
import { staffRoutes } from './routes-staff.js';
import { chatRoutes } from './routes-chat.js';
import { HomePage } from './pages/home.js';
import { ScreenError } from './pages/screen-error.js';
import { SettingsPage } from './pages/settings.js';
import { family, teacher } from './role-bundles.js';
import { useMe } from './session/session.js';

const StudentSchedulePage = family('StudentSchedulePage');
const TeacherSchedulePage = teacher('TeacherSchedulePage');
const StudentResultsPage = family('StudentResultsPage');
const GuardianResultsPage = family('GuardianResultsPage');
const GuardianAbsencePage = family('GuardianAbsencePage');
const StudentAbsencePage = family('StudentAbsencePage');
const StudentProfilePage = family('StudentProfilePage');
const TeacherProfilePage = teacher('TeacherProfilePage');
const GuardianReceiptPage = family('GuardianReceiptPage');
const GuardianTestResultPage = family('GuardianTestResultPage');

const home = createRoute({ getParentRoute: () => root, path: '/', component: HomePage });
const settings = createRoute({
  getParentRoute: () => root,
  path: '/settings',
  component: SettingsPage,
});
const forbidden = createRoute({
  getParentRoute: () => root,
  path: '/forbidden',
  component: ForbiddenPage,
});

function ScheduleRoute() {
  const me = useMe();
  if (me.activeRole === 'student') return <StudentSchedulePage />;
  return <TeacherSchedulePage />;
}

function ResultsRoute() {
  const me = useMe();
  if (me.activeRole === 'student') return <StudentResultsPage />;
  return <GuardianResultsPage />;
}

/** «Darsga kelolmayman»: ota-ona — farzandi, oʻquvchi — oʻzi uchun. */
function AbsenceRoute() {
  const me = useMe();
  if (me.activeRole === 'student') return <StudentAbsencePage />;
  return <GuardianAbsencePage />;
}

function ProfileRoute() {
  const me = useMe();
  if (me.activeRole === 'student') return <StudentProfilePage />;
  return <TeacherProfilePage />;
}

// Ustoz (teacher)
const teacherGroups = createRoute({
  getParentRoute: () => root,
  path: '/groups',
  component: teacher('TeacherGroupsPage'),
});
const teacherSchedule = createRoute({
  getParentRoute: () => root,
  path: '/schedule',
  component: ScheduleRoute,
});
const teacherLesson = createRoute({
  getParentRoute: () => root,
  path: '/lesson/$id',
  component: teacher('LessonPage'),
});
const teacherLessonGrades = createRoute({
  getParentRoute: () => root,
  path: '/lesson/$id/grades',
  component: teacher('LessonGradesPage'),
});
const teacherQuickTest = createRoute({
  getParentRoute: () => root,
  path: '/lesson/$id/quick-test',
  component: teacher('TeacherQuickTestPage'),
});
const teacherGroup = createRoute({
  getParentRoute: () => root,
  path: '/group/$id',
  component: teacher('TeacherGroupPage'),
});
const teacherTests = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests',
  component: teacher('TeacherTestsPage'),
});
const teacherTestCreate = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/new',
  component: teacher('TeacherTestCreatePage'),
});
const teacherOnlineNew = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/online/new',
  component: teacher('TeacherOnlineCreatePage'),
});
const teacherQuestionImport = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/import-questions',
  component: teacher('TeacherQuestionImportPage'),
});
const teacherOnlineKey = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/$testId/key',
  component: teacher('TeacherOnlineKeyPage'),
});
const teacherOnlineTest = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/$testId/online',
  component: teacher('TeacherOnlineTestPage'),
});
const teacherPaper = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/$testId/paper',
  component: teacher('TeacherPaperAnswersPage'),
});
const teacherTestImport = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/$testId/import',
  component: teacher('TeacherTestImportPage'),
});
// T-319 Savol-javob (MT-15, MT-16).
const teacherOral = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/oral',
  component: teacher('TeacherOralListPage'),
});
const teacherOralNew = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/oral/new',
  component: teacher('TeacherOralNewPage'),
});
const teacherOralEdit = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/oral/$oralId',
  component: teacher('TeacherOralEditPage'),
});
const teacherCodes = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/codes',
  component: teacher('TeacherCodesPage'),
});
const teacherAnnounce = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/announce',
  component: teacher('TeacherAnnouncePage'),
});
const teacherStudent = createRoute({
  getParentRoute: () => root,
  path: '/group/$groupId/student/$id',
  component: teacher('TeacherStudentPage'),
});
const teacherComment = createRoute({
  getParentRoute: () => root,
  path: '/group/$groupId/student/$id/comment/$lessonId',
  component: teacher('TeacherCommentPage'),
});
const teacherProfile = createRoute({
  getParentRoute: () => root,
  path: '/profile',
  component: ProfileRoute,
});

const teacherPick = createRoute({
  getParentRoute: () => root,
  path: '/pick/$action',
  component: teacher('TeacherPickGroupPage'),
});

const teacherPayroll = createRoute({
  getParentRoute: () => root,
  path: '/payroll/$id',
  component: teacher('TeacherPayrollPage'),
});

// Ota-ona (guardian)
const guardianResults = createRoute({
  getParentRoute: () => root,
  path: '/results',
  component: ResultsRoute,
});
const guardianPayments = createRoute({
  getParentRoute: () => root,
  path: '/payments',
  component: family('GuardianPaymentsPage'),
});
const guardianReceipt = createRoute({
  getParentRoute: () => root,
  path: '/receipt/$number',
  component: function ReceiptRoute() {
    const { number } = guardianReceipt.useParams();
    return <GuardianReceiptPage number={number} />;
  },
});
const guardianTestResult = createRoute({
  getParentRoute: () => root,
  path: '/child-test/$testId',
  component: function ChildTestRoute() {
    const { testId } = guardianTestResult.useParams();
    return <GuardianTestResultPage testId={testId} />;
  },
});
const guardianMore = createRoute({
  getParentRoute: () => root,
  path: '/more',
  component: family('GuardianMorePage'),
});

// Xodim (staff - admin/director)

const guardianPay = createRoute({
  getParentRoute: () => root,
  path: '/pay',
  component: family('GuardianPayPage'),
});
const guardianSubmission = createRoute({
  getParentRoute: () => root,
  path: '/submission/$id',
  component: family('GuardianSubmissionPage'),
});
const guardianAbsence = createRoute({
  getParentRoute: () => root,
  path: '/absence',
  component: AbsenceRoute,
});
const guardianNotifySettings = createRoute({
  getParentRoute: () => root,
  path: '/notifications',
  component: family('GuardianNotifySettingsPage'),
});

const routeTree = root.addChildren([
  home,
  settings,
  forbidden,
  teacherGroups,
  teacherSchedule,
  teacherLesson,
  teacherLessonGrades,
  teacherQuickTest,
  teacherGroup,
  teacherTests,
  teacherTestCreate,
  teacherTestImport,
  teacherOnlineNew,
  teacherQuestionImport,
  teacherOnlineKey,
  teacherOnlineTest,
  teacherPaper,
  teacherAnnounce,
  teacherOral,
  teacherOralNew,
  teacherOralEdit,
  teacherCodes,
  teacherStudent,
  teacherComment,
  teacherProfile,
  teacherPayroll,
  teacherPick,
  guardianResults,
  guardianPayments,
  guardianReceipt,
  guardianTestResult,
  guardianMore,
  guardianPay,
  guardianSubmission,
  guardianAbsence,
  guardianNotifySettings,
  ...staffRoutes,
  ...chatRoutes,
  ...resultsRoutes,
  ...studentTestRoutes,
]);

/**
 * Xotiradagi tarix: Telegram URL hash'ida `tgWebAppData` bor — unga tegmaymiz;
 * orqaga yurish faqat `BackButton` orqali. Boshlang'ich yo'l — deep link (screens.md §5).
 */
export const createAppRouter = (initialPath = '/') =>
  createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
    defaultErrorComponent: ScreenError,
  });

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
