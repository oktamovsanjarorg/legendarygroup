import { webMessages as t } from '@lg/i18n';
import { EmptyState, ErrorState } from '@lg/ui-web';
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  type RouterHistory,
  redirect,
} from '@tanstack/react-router';
import { AppLayout } from './layout/app-layout.js';
import { HandoffPage } from './pages/handoff.js';
import { HomePage } from './pages/home.js';
import { LoginPage } from './pages/login.js';
import { SessionsPage } from './pages/sessions.js';
import { VerifyPage } from './pages/verify.js';

// T-504: bo'limlar alohida bo'lak, ochilganda (havolaga sichqoncha borganda oldindan) yuklanadi; kirish va bosh sahifa asosiy faylda.
const DebtorsPage = lazyRouteComponent(() => import('./routes/billing/debtors.js'), 'DebtorsPage');
const ApprovalsPage = lazyRouteComponent(
  () => import('./routes/billing/approvals.js'),
  'ApprovalsPage',
);
const CashPage = lazyRouteComponent(() => import('./routes/billing/cash.js'), 'CashPage');
const DiscountsPage = lazyRouteComponent(
  () => import('./routes/billing/discounts.js'),
  'DiscountsPage',
);
const PayEntryPage = lazyRouteComponent(
  () => import('./routes/billing/pay-entry.js'),
  'PayEntryPage',
);
const PaymentDetailPage = lazyRouteComponent(
  () => import('./routes/billing/payment-detail.js'),
  'PaymentDetailPage',
);
const QueuePage = lazyRouteComponent(() => import('./routes/billing/queue.js'), 'QueuePage');
const AttendancePage = lazyRouteComponent(
  () => import('./routes/attendance/index.js'),
  'AttendancePage',
);
const AnnouncementsPage = lazyRouteComponent(
  () => import('./routes/announcements/index.js'),
  'AnnouncementsPage',
);
const AuditPage = lazyRouteComponent(() => import('./routes/audit/index.js'), 'AuditPage');
const CalendarPage = lazyRouteComponent(() => import('./routes/calendar/index.js'), 'CalendarPage');
const CoursesPage = lazyRouteComponent(() => import('./routes/courses/index.js'), 'CoursesPage');
const ExpensesPage = lazyRouteComponent(
  () => import('./routes/finance/expenses.js'),
  'ExpensesPage',
);
const PayrollPage = lazyRouteComponent(() => import('./routes/finance/payroll.js'), 'PayrollPage');
const PnlPage = lazyRouteComponent(() => import('./routes/finance/pnl.js'), 'PnlPage');
const FailedMessagesPage = lazyRouteComponent(
  () => import('./routes/failed-messages/index.js'),
  'FailedMessagesPage',
);
const ForecastsPage = lazyRouteComponent(
  () => import('./routes/forecasts/index.js'),
  'ForecastsPage',
);
const ReportsPage = lazyRouteComponent(() => import('./routes/reports/index.js'), 'ReportsPage');
const TestsPage = lazyRouteComponent(() => import('./routes/tests/index.js'), 'TestsPage');
const TicketsPage = lazyRouteComponent(() => import('./routes/tickets/index.js'), 'TicketsPage');
const GroupsPage = lazyRouteComponent(() => import('./routes/groups/index.js'), 'GroupsPage');
const HelpPage = lazyRouteComponent(() => import('./routes/help/index.js'), 'HelpPage');
const LandingPage = lazyRouteComponent(() => import('./routes/landing/index.js'), 'LandingPage');
const LeadsPage = lazyRouteComponent(() => import('./routes/leads/index.js'), 'LeadsPage');
const LinkRequestsPage = lazyRouteComponent(
  () => import('./routes/link-requests/index.js'),
  'LinkRequestsPage',
);
const SettingsPage = lazyRouteComponent(() => import('./routes/settings/index.js'), 'SettingsPage');
const StaffPage = lazyRouteComponent(() => import('./routes/staff/index.js'), 'StaffPage');
const StudentCardPage = lazyRouteComponent(
  () => import('./routes/students/card.js'),
  'StudentCardPage',
);
const StudentsPage = lazyRouteComponent(() => import('./routes/students/index.js'), 'StudentsPage');
const WizardPage = lazyRouteComponent(() => import('./routes/wizard/index.js'), 'WizardPage');

const root = createRootRoute({
  component: Outlet,
  notFoundComponent: () => <EmptyState title={t.states.notFound} />,
  // Ekrandagi kutilmagan xato butun ilovani oq sahifaga aylantirmasin.
  errorComponent: ({ reset }) => <ErrorState message={t.states.crashed} onRetry={reset} />,
});
const login = createRoute({
  getParentRoute: () => root,
  path: '/login',
  component: () => <LoginPage />,
});
/** Eski taklif havolalari (Q-98 gacha) — endi kirish faqat Telegram orqali. */
const invite = createRoute({
  getParentRoute: () => root,
  path: '/invite/$token',
  beforeLoad: () => {
    throw redirect({ to: '/login' });
  },
});
const verify = createRoute({
  getParentRoute: () => root,
  path: '/verify/$token',
  component: function Verify() {
    return <VerifyPage token={verify.useParams().token} />;
  },
});
const handoff = createRoute({
  getParentRoute: () => root,
  path: '/handoff',
  component: () => <HandoffPage />,
});
const landing = createRoute({
  getParentRoute: () => root,
  path: '/landing',
  component: () => <LandingPage />,
});
const app = createRoute({ getParentRoute: () => root, id: 'app', component: AppLayout });
const home = createRoute({ getParentRoute: () => app, path: '/', component: HomePage });
const sessions = createRoute({
  getParentRoute: () => app,
  path: '/sessions',
  component: SessionsPage,
});
const courses = createRoute({
  getParentRoute: () => app,
  path: '/courses',
  component: CoursesPage,
});
const groups = createRoute({ getParentRoute: () => app, path: '/groups', component: GroupsPage });
const calendar = createRoute({
  getParentRoute: () => app,
  path: '/calendar',
  component: CalendarPage,
});
const students = createRoute({
  getParentRoute: () => app,
  path: '/students',
  component: StudentsPage,
});
const studentCard = createRoute({
  getParentRoute: () => app,
  path: '/students/$id',
  component: function StudentCard() {
    const { id } = studentCard.useParams();
    return <StudentCardPage key={id} id={id} />;
  },
});
const leads = createRoute({ getParentRoute: () => app, path: '/leads', component: LeadsPage });
const staff = createRoute({ getParentRoute: () => app, path: '/staff', component: StaffPage });
const payNew = createRoute({
  getParentRoute: () => app,
  path: '/payments/new',
  component: PayEntryPage,
});
const payment = createRoute({
  getParentRoute: () => app,
  path: '/payments/$id',
  component: function Payment() {
    const { id } = payment.useParams();
    return <PaymentDetailPage key={id} id={id} />;
  },
});
const queue = createRoute({
  getParentRoute: () => app,
  path: '/payments/queue',
  component: QueuePage,
});
const debtors = createRoute({
  getParentRoute: () => app,
  path: '/debtors',
  component: DebtorsPage,
});
const discounts = createRoute({
  getParentRoute: () => app,
  path: '/discounts',
  component: DiscountsPage,
});
const cash = createRoute({ getParentRoute: () => app, path: '/cash', component: CashPage });
const approvals = createRoute({
  getParentRoute: () => app,
  path: '/approvals',
  component: ApprovalsPage,
});
const attendanceGrid = createRoute({
  getParentRoute: () => app,
  path: '/attendance',
  component: AttendancePage,
});
const settings = createRoute({
  getParentRoute: () => app,
  path: '/settings',
  component: SettingsPage,
});
const linkRequests = createRoute({
  getParentRoute: () => app,
  path: '/link-requests',
  component: LinkRequestsPage,
});
const expensesRoute = createRoute({
  getParentRoute: () => app,
  path: '/expenses',
  component: ExpensesPage,
});
const pnl = createRoute({ getParentRoute: () => app, path: '/pnl', component: PnlPage });
const payroll = createRoute({
  getParentRoute: () => app,
  path: '/payroll',
  component: PayrollPage,
});
const reports = createRoute({
  getParentRoute: () => app,
  path: '/reports',
  component: ReportsPage,
});
const forecasts = createRoute({
  getParentRoute: () => app,
  path: '/forecasts',
  component: ForecastsPage,
});
const tickets = createRoute({
  getParentRoute: () => app,
  path: '/tickets',
  component: TicketsPage,
});
const failedMessages = createRoute({
  getParentRoute: () => app,
  path: '/failed-messages',
  component: FailedMessagesPage,
});
const announcements = createRoute({
  getParentRoute: () => app,
  path: '/announcements',
  component: AnnouncementsPage,
});
const testsRoute = createRoute({
  getParentRoute: () => app,
  path: '/tests',
  component: TestsPage,
});
const audit = createRoute({ getParentRoute: () => app, path: '/audit', component: AuditPage });
const wizard = createRoute({ getParentRoute: () => app, path: '/wizard', component: WizardPage });
const helpRoute = createRoute({ getParentRoute: () => app, path: '/help', component: HelpPage });

const routeTree = root.addChildren([
  login,
  invite,
  verify,
  handoff,
  landing,
  app.addChildren([
    home,
    students,
    studentCard,
    leads,
    courses,
    groups,
    calendar,
    staff,
    sessions,
    wizard,
    helpRoute,
    payNew,
    audit,
    reports,
    forecasts,
    announcements,
    testsRoute,
    tickets,
    failedMessages,
    payroll,
    pnl,
    expensesRoute,
    linkRequests,
    settings,
    attendanceGrid,
    debtors,
    approvals,
    cash,
    discounts,
    payment,
    queue,
  ]),
]);

/** Testlarda — `createMemoryHistory`. */
export const createAppRouter = (history?: RouterHistory) =>
  createRouter({ routeTree, history, defaultPreload: 'intent' });

export const router = createAppRouter();

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
