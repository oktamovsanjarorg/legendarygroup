import type { Meta, StoryObj } from '@storybook/react-vite';
import { studentTests } from '../../data/student-tests.js';
import { OfflineFrame, STUDENT_TABS, stateStories, TabRoot } from '../story-kit.js';
import { OPEN_TESTS, PROGRESS, SCORED_TEST } from './mock.js';
import { StudentTestsView } from './online-tests.js';

const noop = () => undefined;
const nowMs = Date.parse('2026-11-18T08:00:00Z');
const tests = studentTests([...OPEN_TESTS, SCORED_TEST], PROGRESS.testResults);

const meta: Meta = {
  title: 'miniapp/Oʻquvchi/M-STU-06 Testlar',
  decorators: [
    (Story) => (
      <TabRoot active="/tests" tabs={STUDENT_TABS}>
        <Story />
      </TabRoot>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  tags: ['primary'],
  render: () => <StudentTestsView tests={tests} nowMs={nowMs} onOpen={noop} />,
};
export const Empty: Story = {
  render: () => <StudentTestsView tests={studentTests([])} nowMs={nowMs} onOpen={noop} />,
};
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      <StudentTestsView tests={tests} nowMs={nowMs} onOpen={noop} onRetry={noop} />
    </OfflineFrame>
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
