import type { StudentProgressResponse } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { studentStats } from '../../data/student-numbers.js';
import { OfflineFrame, STUDENT_TABS, stateStories, TabRoot } from '../story-kit.js';
import { LESSON, PROGRESS, TODAY } from './mock.js';
import { StudentResultsView } from './results.js';

const stats = (progress: StudentProgressResponse | null) =>
  studentStats({ progress, tests: [], lessons: progress ? [LESSON] : [] }, TODAY);

const meta: Meta = {
  title: 'miniapp/Oʻquvchi/M-STU-03 Natijalar',
  decorators: [
    (Story) => (
      <TabRoot active="/results" tabs={STUDENT_TABS}>
        <Story />
      </TabRoot>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof meta>;

/** Guruhdagi oʻrin, oy kunlari va bitta grafik. */
export const Default: Story = {
  tags: ['primary'],
  render: () => <StudentResultsView stats={stats(PROGRESS)} />,
};
/** Hali bitta dars va bitta baho. */
export const OneGrade: Story = {
  render: () => (
    <StudentResultsView
      stats={stats({
        ...PROGRESS,
        rank: null,
        gradesTrend: PROGRESS.gradesTrend.slice(0, 1),
        attendanceTrend: PROGRESS.attendanceTrend.slice(0, 1),
        testResults: [],
      })}
    />
  ),
};
export const Empty: Story = { render: () => <StudentResultsView stats={stats(null)} /> };
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      <StudentResultsView stats={stats(PROGRESS)} />
    </OfflineFrame>
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
