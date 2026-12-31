import { createMemoryHistory, createRoute, createRouter, redirect } from '@tanstack/react-router';
import { ForbiddenPage } from './layout.js';
import { root } from './route-root.js';
import { resultsRoutes } from './routes-results.js';
import { testRoutes } from './routes-tests.js';
import { staffRoutes } from './routes-staff.js';
import { chatRoutes } from './routes-chat.js';
import { HomePage } from './pages/home.js';
import { ScreenError } from './pages/screen-error.js';
import { SettingsPage } from './pages/settings.js';
import { family, teacher } from './role-bundles.js';
import { useMe } from './session/session.js';

const StudentSchedulePage = family('StudentSchedulePage');
const GuardianSchedulePage = family('GuardianSchedulePage');
const TeacherSchedulePage = teacher('TeacherSchedulePage');
const StudentResultsPage = family('StudentResultsPage');
const GuardianResultsPage = family('GuardianResultsPage');
const GuardianAbsencePage = family('GuardianAbsencePage');
const StudentAbsencePage = family('StudentAbsencePage');
const StudentProfilePage = family('StudentProfilePage');
const TeacherMorePage = teacher('TeacherMorePage');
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
  if (me.activeRole === 'guardian') return <GuardianSchedulePage />;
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
  return <TeacherMorePage />;
}

// Ustoz (teacher)
const teacherAttendance = createRoute({
  getParentRoute: () => root,
  path: '/attendance',
  component: teacher('TeacherAttendancePage'),
});
const teacherGroups = createRoute({
  getParentRoute: () => root,
  path: '/groups',
  component: teacher('TeacherStudentsPage'),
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
// Eski manzillar (T-612): test yaratishning hamma yoʻli — bitta «Yangi test» sahifasi.
const teacherQuickTest = createRoute({
  getParentRoute: () => root,
  path: '/lesson/$id/quick-test',
  component: teacher('QuickTestRedirect'),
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
  beforeLoad: ({ params }) => {
    throw redirect({
      to: '/tests/new',
      search: { mode: 'paper', group: params.id },
      replace: true,
    });
  },
});
const teacherQuestionImport = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/import-questions',
  beforeLoad: ({ params }) => {
    throw redirect({
      to: '/tests/new',
      search: { mode: 'write', group: params.id },
      replace: true,
    });
  },
});
const teacherTestImport = createRoute({
  getParentRoute: () => root,
  path: '/group/$id/tests/$testId/import',
  component: teacher('TeacherTestImportPage'),
});
// T-319 Savol-javob (MT-15, MT-16).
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

const teacherPayrollList = createRoute({
  getParentRoute: () => root,
  path: '/payroll',
  component: teacher('TeacherPayrollListPage'),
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
// Eski manzillar (T-564): «Koʻproq» sahifasi va xabar sozlamalari yoʻq — ochiq qolgan havola yiqilmaydi.
const oldMore = createRoute({
  getParentRoute: () => root,
  path: '/more',
  beforeLoad: () => {
    throw redirect({ to: '/', replace: true });
  },
});
const oldNotifications = createRoute({
  getParentRoute: () => root,
  path: '/notifications',
  beforeLoad: () => {
    throw redirect({ to: '/settings', replace: true });
  },
});

/**
 * Olib tashlangan sahifalar (T-625): ochiq qolgan eski havola xato bermaydi, «Bugun»ga ochiladi.
 */
const REMOVED_PATHS = [
  '/staff/assistant',
  '/staff/forecasts',
  '/staff/cash',
  '/staff/settings/start',
  '/staff/sessions',
  '/group/$id/oral',
  '/group/$id/oral/new',
  '/group/$id/oral/$oralId',
] as const;
const removedRoutes = REMOVED_PATHS.map((path) =>
  createRoute({
    getParentRoute: () => root,
    path,
    beforeLoad: () => {
      throw redirect({ to: '/', replace: true });
    },
  }),
);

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
const routeTree = root.addChildren([
  home,
  settings,
  forbidden,
  teacherAttendance,
  teacherGroups,
  teacherSchedule,
  teacherLesson,
  teacherLessonGrades,
  teacherQuickTest,
  teacherGroup,
  teacherTests,
  teacherTestCreate,
  teacherTestImport,
  teacherQuestionImport,
  teacherAnnounce,
  teacherCodes,
  teacherStudent,
  teacherComment,
  teacherProfile,
  teacherPayrollList,
  teacherPayroll,
  teacherPick,
  guardianResults,
  guardianPayments,
  guardianReceipt,
  guardianTestResult,
  oldMore,
  guardianPay,
  guardianSubmission,
  guardianAbsence,
  oldNotifications,
  ...removedRoutes,
  ...staffRoutes,
  ...chatRoutes,
  ...resultsRoutes,
  ...testRoutes,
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
    // «Orqaga» — roʻyxatning oʻsha joyiga, tepasiga emas (T-545).
    scrollRestoration: true,
  });

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
