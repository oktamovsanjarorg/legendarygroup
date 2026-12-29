import { miniappMessages as t } from '@lg/i18n';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { must, OfflineFrame, STAFF_TABS, stateStories, TabRoot } from '../story-kit.js';
import { ApprovalDecisionView, ApprovalsView } from './approvals.js';
import { type StaffDashboardProps, StaffDashboardView } from './dashboard.js';
import type { HomeLesson } from '../../data/home-lessons.js';
import { HomeLessons, type HomeLessonsProps } from './home-lessons.js';
import { staffTodos } from '../../data/staff-todo.js';
import { ResultsHomeCard } from '../results/home-card.js';
import { overviewMock } from '../results/results-mock.js';
import { StaffMoreView, StaffOtherView } from './more.js';
import { ROLE_PERMISSIONS } from '@lg/contracts';
import { staffMenuFor } from '../../data/staff-menu.js';
import { APPROVALS, GUARDIANS, KPI, QUEUE, STUDENTS } from './mock.js';
import { ReviewView } from './review.js';
import { matchStudents, SearchView } from './search.js';
import { StudentListView } from './student-list.js';
import { DEFAULT_FILTERS } from '../../data/staff-students.js';
import { groupOptions, subjectOptions } from '../../data/student-filter-options.js';
import { StudentCardView } from './student-card.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Xodim/MS-01–06' };
export default meta;
type Story = StoryObj<typeof meta>;

const root = (active: string, node: React.ReactNode) => (
  <TabRoot active={active} tabs={STAFF_TABS}>
    {node}
  </TabRoot>
);
const all = () => true;
const results = <ResultsHomeCard total={overviewMock.total} onOpen={noop} onAttention={noop} />;
const first = must(QUEUE[0]);
const dup = must(QUEUE[1]);
const discount = must(APPROVALS[0]);
const student = must(STUDENTS[0]);

const TODAY = '2026-11-12';
const COUNTS = {
  chatWaiting: 3,
  oldUnmarked: [{ lessonId: 'l0', groupName: 'Kimyo 11-sinf', date: '2026-11-10' }],
};
const row = (id: string, start: string, end: string, extra: Partial<HomeLesson>): HomeLesson => ({
  id,
  group: 'IELTS 6.0 — B1',
  teacher: 'Karimova Nodira',
  room: '1-xona',
  start,
  end,
  state: 'later',
  came: 0,
  expected: 12,
  ...extra,
});
const LESSONS: readonly HomeLesson[] = [
  row('l1', '08:00', '09:30', { state: 'marked', came: 11 }),
  row('l2', '09:00', '10:30', { state: 'mark', group: '9-A matematika' }),
  row('l3', '11:00', '12:30', { state: 'now', group: 'Ingliz tili B1' }),
  row('l4', '14:00', '15:30', { state: 'cancelled', group: 'Fizika 10-sinf' }),
  row('l5', '16:00', '17:30', { group: 'Kimyo 11-sinf', teacher: null, room: null }),
];
const lessons = (p: Partial<HomeLessonsProps<HomeLesson>>) => (
  <HomeLessons
    date={TODAY}
    today={TODAY}
    lessons={LESSONS}
    failed={false}
    onRetry={noop}
    onMark={noop}
    onOpen={noop}
    onSchedule={noop}
    {...p}
  />
);
const home = (p: Partial<StaffDashboardProps>) =>
  root(
    '/',
    <StaffDashboardView
      k={KPI}
      today={TODAY}
      lessons={lessons({})}
      results={results}
      onOpen={{ payments: noop, attendance: noop }}
      {...p}
    />,
  );

export const MS01_Director: Story = {
  tags: ['primary'],
  render: () => home({ todos: staffTodos(KPI, all, COUNTS, true) }),
};
/** T-220: kutayotgan ish yo'q — «Hammasi joyida»; bugun dars ham yoʻq. */
export const MS01_AllDone: Story = {
  render: () =>
    home({
      k: { ...KPI, lessons: 0, marked: 0, attendancePercent: null, unmarkedList: [] },
      lessons: lessons({ lessons: [] }),
      allDone: true,
    }),
};
/** Admin: so'rovlar ishi yo'q; darslar roʻyxati koʻrinmasa — belgilanmagani «Eʼtibor kerak»da. */
export const MS01_Admin: Story = {
  render: () => {
    const k = { ...KPI, approvals: undefined };
    return home({ k, todos: staffTodos(k, all), lessons: undefined });
  },
};
export const MS01_LessonsLoading: Story = {
  render: () => home({ lessons: lessons({ lessons: undefined }) }),
};
export const MS01_LessonsFailed: Story = {
  render: () => home({ lessons: lessons({ lessons: undefined, failed: true }) }),
};
export const MS01_Offline: Story = {
  render: () => <OfflineFrame>{home({})}</OfflineFrame>,
};
/** FR-PAY-4: ≤ 3 teginish — bildirishnoma → ochish → Tasdiqlash. */
export const MS02_Review: Story = {
  tags: ['primary'],
  render: () => <ReviewView item={first} position={1} total={3} onApprove={noop} onReject={noop} />,
};
export const MS02_Duplicate: Story = {
  render: () => <ReviewView item={dup} position={2} total={3} onApprove={noop} onReject={noop} />,
};
export const MS02_Locked: Story = {
  render: () => (
    <ReviewView
      item={{ ...first, lockedBy: 'Rahimova Gulnoza' }}
      position={1}
      total={3}
      onApprove={noop}
      onReject={noop}
    />
  ),
};
export const MS02_Empty: Story = {
  render: () =>
    root(
      '/queue',
      <ReviewView item={null} position={0} total={0} onApprove={noop} onReject={noop} />,
    ),
};
export const MS03_List: Story = {
  tags: ['primary'],
  render: () => root('/approvals', <ApprovalsView items={APPROVALS} onOpen={noop} />),
};
export const MS03_Decision: Story = {
  tags: ['primary'],
  render: () => <ApprovalDecisionView r={discount} onApprove={noop} onReject={noop} />,
};
export const MS03_Empty: Story = {
  render: () => root('/approvals', <ApprovalsView items={[]} onOpen={noop} />),
};
export const MS04_Results: Story = {
  tags: ['primary'],
  render: () =>
    root(
      '/search',
      <SearchView
        query="ali"
        results={matchStudents('ali', STUDENTS)}
        onQuery={noop}
        onOpen={noop}
      />,
    ),
};
export const MS04_Start: Story = {
  render: () => root('/search', <SearchView query="" results={[]} onQuery={noop} onOpen={noop} />),
};
export const MS04_NotFound: Story = {
  render: () =>
    root('/search', <SearchView query="Rustamov" results={[]} onQuery={noop} onOpen={noop} />),
};
const listProps = {
  filters: DEFAULT_FILTERS,
  courses: [
    { id: 'c1', name: 'Robototexnika' },
    { id: 'c2', name: 'Ingliz tili' },
    { id: 'c3', name: 'Matematika' },
  ],
  loading: false,
  loadingMore: false,
  onFilters: noop,
  onMore: noop,
  onOpen: noop,
};
export const MS04_List: Story = {
  render: () =>
    root(
      '/search',
      <StudentListView
        {...listProps}
        counts={{ active: 128, noGroup: 7, archived: 23 }}
        items={STUDENTS}
        hasMore
      />,
    ),
};
/** T-524: prod'dagidek — bitta kurs «1-guruh», fan yorligʻi yoʻq, nomlar har xil yozilgan. */
const prodGroups = [
  { id: 'g2', name: 'Kimyo(2-guruh)', subject: null, course: { id: 'c1' } },
  { id: 'g1', name: 'Kimyo (1-guruh )', subject: null, course: { id: 'c1' } },
  { id: 'g3', name: 'Ingiliz tili', subject: null, course: { id: 'c1' } },
];
export const MS04_GroupFilter: Story = {
  render: () =>
    root(
      '/search',
      <StudentListView
        {...listProps}
        courses={[{ id: 'c1', name: '1-guruh' }]}
        subjects={subjectOptions(prodGroups)}
        groups={groupOptions(prodGroups, DEFAULT_FILTERS)}
        counts={{ active: 118, noGroup: 0, archived: 5 }}
        items={STUDENTS}
        hasMore
      />,
    ),
};
const labelled = prodGroups.map((g) => ({
  ...g,
  subject: g.id === 'g3' ? 'Ingliz tili' : 'Kimyo',
}));
export const MS04_SubjectFilter: Story = {
  render: () =>
    root(
      '/search',
      <StudentListView
        {...listProps}
        courses={[{ id: 'c1', name: '1-guruh' }]}
        subjects={subjectOptions(labelled)}
        groups={groupOptions(labelled, DEFAULT_FILTERS)}
        items={STUDENTS}
        hasMore
      />,
    ),
};
export const MS04_ListEmpty: Story = {
  render: () =>
    root(
      '/search',
      <StudentListView
        {...listProps}
        filters={{ ...DEFAULT_FILTERS, courseId: 'c3' }}
        items={[]}
        hasMore={false}
      />,
    ),
};
export const MS05_Card: Story = {
  tags: ['primary'],
  render: () => <StudentCardView s={student} guardians={GUARDIANS} onResults={noop} />,
};
const moreMenu = staffMenuFor(ROLE_PERMISSIONS.director);
/** MS-06 Yana — Direktor. */
export const MS06_Yana: Story = {
  tags: ['primary'],
  render: () =>
    root(
      '/staff/more',
      <StaffMoreView
        menu={moreMenu}
        who="Rasulov Akmal · Direktor"
        counts={{ chat: 3, joinRequests: 2 }}
        notes={{ ...t.staffMore.hints, groups: '5 ta guruh', tests: '1 ta ochiq' }}
        onOpen={noop}
        onOther={noop}
      />,
    ),
};
/** «Boshqa imkoniyatlar»: kam ishlatiladigan boʻlimlar va qidiruv. */
export const MS06_Boshqa: Story = {
  render: () =>
    root(
      '/staff/more',
      <StaffOtherView menu={moreMenu} counts={{ queue: 2, leads: 2 }} onOpen={noop} />,
    ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
