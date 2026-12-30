import type { Meta, StoryObj } from '@storybook/react-vite';
import { stateStories } from '../story-kit.js';
import { CHILD_TABS, MONTH, MONTHLY, RESULTS, RESULTS_EMPTY, TEST_RESULT, WEEKLY } from './mock.js';
import { ReportView } from './report.js';
import { ResultsView } from './results.js';
import { TestResultView } from './test-result.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ota-ona/MG-02–04 Natijalar va hisobot' };
export default meta;
type Story = StoryObj<typeof meta>;

export const MG02_Results: Story = {
  tags: ['primary'],
  render: () => (
    <ResultsView
      childTabs={CHILD_TABS}
      selected="c1"
      onSelect={noop}
      data={RESULTS}
      month={MONTH}
    />
  ),
};
/** Yangi oʻquvchi: hali dars ham, baho ham yoʻq. */
export const MG02_NewStudent: Story = {
  render: () => (
    <ResultsView
      childTabs={CHILD_TABS}
      selected="c2"
      onSelect={noop}
      data={RESULTS_EMPTY}
      month={null}
    />
  ),
};
/** Q-42: o'rin yo'q — faqat guruh o'rtachasi. */
export const MG03_TestResult: Story = {
  tags: ['primary'],
  render: () => <TestResultView r={TEST_RESULT} />,
};
/** T-261: test hali ochiq — «eng koʻp xato qilingan savollar» yopilgach. */
export const MG03_TestOpen: Story = {
  render: () => <TestResultView r={{ ...TEST_RESULT, closed: false, hardest: [] }} />,
};
export const MG04_Weekly: Story = {
  tags: ['primary'],
  render: () => <ReportView r={WEEKLY} onPdf={noop} />,
};
export const MG04_MonthlyPdf: Story = { render: () => <ReportView r={MONTHLY} onPdf={noop} /> };
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
