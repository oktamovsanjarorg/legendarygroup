import type { Meta, StoryObj } from '@storybook/react-vite';
import { studentStats } from '../../data/student-numbers.js';
import { OfflineFrame, STUDENT_TABS, stateStories, TabRoot } from '../story-kit.js';
import { AFTER, OPEN_TESTS, PROGRESS, SCORED_TEST, todayProps, TODAY } from './mock.js';
import { StudentNumbersSection, StudentTodayView } from './today.js';
import { LastResultSection, OpenTestsSection } from './today-tests.js';

const noop = () => undefined;
const numbers = (
  <StudentNumbersSection
    stats={studentStats({ progress: PROGRESS, tests: [], lessons: [] }, TODAY)}
    onMore={noop}
  />
);
const lastResult = <LastResultSection item={SCORED_TEST} onOpen={noop} onAll={noop} />;

const meta: Meta = {
  title: 'miniapp/Oʻquvchi/M-STU-01 Bugun',
  decorators: [
    (Story) => (
      <TabRoot active="/" tabs={STUDENT_TABS}>
        <Story />
      </TabRoot>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof meta>;

/** Bugun dars bor, hali boshlanmagan. */
export const Default: Story = {
  tags: ['primary'],
  render: () => <StudentTodayView {...todayProps()} lastResult={lastResult} numbers={numbers} />,
};
/** T-263: ochiq testlar — qolgan vaqt va «Boshlash». */
export const WithTests: Story = {
  render: () => (
    <StudentTodayView
      {...todayProps()}
      tests={
        <OpenTestsSection
          items={OPEN_TESTS}
          nowMs={Date.parse('2026-11-18T08:00:00Z')}
          onOpen={noop}
        />
      }
      lastResult={lastResult}
    />
  ),
};
/** Bugungi dars tugadi, davomat belgilangan — koʻk kartada keyingisi. */
export const Present: Story = {
  render: () => (
    <StudentTodayView {...todayProps(AFTER, 'present')} lastResult={lastResult} numbers={numbers} />
  ),
};
/** Yaqin ikki haftada dars yoʻq. */
export const Empty: Story = {
  render: () => <StudentTodayView {...todayProps()} lessons={[]} />,
};
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      <StudentTodayView {...todayProps()} />
    </OfflineFrame>
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
