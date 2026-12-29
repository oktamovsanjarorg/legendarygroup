import type { Meta, StoryObj } from '@storybook/react-vite';
import { DayStrip } from '@lg/ui-tg';
import { ClipboardCheck, Coins, Megaphone } from 'lucide-react';
import type { TeacherLesson } from '../../data/teacher-day.js';
import { ResultsHomeCard } from '../results/home-card.js';
import { overviewMock } from '../results/results-mock.js';
import { HomeLessons } from '../staff/home-lessons.js';
import { OfflineFrame, stateStories, TabRoot } from '../story-kit.js';
import { TeacherAttendanceView } from './day.js';
import { lessonNote } from './lesson-note.js';
import { DAY_LESSONS, HOME_TODAY, OLD_LESSONS, TEACHER_TODOS, WEEK } from './mock-home.js';
import { TeacherTodayView } from './today.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-01 Bugun va MT-17 Davomat' };
export default meta;
type Story = StoryObj<typeof meta>;

const week = <DayStrip days={WEEK} selected={HOME_TODAY} today={HOME_TODAY} onSelect={noop} />;
const list = (lessons: readonly TeacherLesson[] | undefined, markNow = false, failed = false) => (
  <HomeLessons
    date={HOME_TODAY}
    today={HOME_TODAY}
    lessons={lessons}
    failed={failed}
    onRetry={noop}
    note={lessonNote}
    markNow={markNow}
    onMark={noop}
    onOpen={noop}
    onSchedule={markNow ? noop : undefined}
  />
);
const today = (lessons: readonly TeacherLesson[] | undefined, failed = false) => (
  <TeacherTodayView
    today={HOME_TODAY}
    lessons={lessons}
    week={week}
    list={list(lessons, false, failed)}
    onMark={noop}
    actions={[
      { key: 'test', label: 'Yangi test', icon: ClipboardCheck, tone: 'violet', onClick: noop },
      { key: 'announce', label: 'Eʼlon', icon: Megaphone, tone: 'amber', onClick: noop },
      { key: 'payroll', label: 'Oyligim', icon: Coins, tone: 'green', onClick: noop },
    ]}
    todos={lessons?.length ? TEACHER_TODOS : []}
    onTodo={noop}
    results={<ResultsHomeCard total={overviewMock.total} onOpen={noop} />}
  />
);

export const Default: Story = {
  tags: ['primary'],
  render: () => <TabRoot active="/">{today(DAY_LESSONS)}</TabRoot>,
};
/** Ketayotgan dars belgilangan: kartada kelganlar soni. */
export const NowMarked: Story = {
  render: () => (
    <TabRoot active="/">
      {today(DAY_LESSONS.map((l) => ({ ...l, state: 'marked' as const, came: l.expected - 1 })))}
    </TabRoot>
  ),
};
export const Empty: Story = { render: () => <TabRoot active="/">{today([])}</TabRoot> };
export const LessonsFailed: Story = {
  render: () => <TabRoot active="/">{today(undefined, true)}</TabRoot>,
};
export const Offline: Story = { render: () => <OfflineFrame>{today(DAY_LESSONS)}</OfflineFrame> };
export const MT17_Attendance: Story = {
  tags: ['primary'],
  render: () => (
    <TabRoot active="/attendance">
      <TeacherAttendanceView
        waiting={2}
        week={week}
        list={list(DAY_LESSONS, true)}
        old={OLD_LESSONS}
        onMark={noop}
      />
    </TabRoot>
  ),
};
export const MT17_Empty: Story = {
  render: () => (
    <TabRoot active="/attendance">
      <TeacherAttendanceView waiting={0} week={week} list={list([])} old={[]} onMark={noop} />
    </TabRoot>
  ),
};
// CSF indekseri destrukturlashni tanimaydi — har holat alohida eksport.
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
