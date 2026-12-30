import type { OverviewBy } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { Span } from '../../data/results.js';
import { stateStories } from '../story-kit.js';
import { JournalView } from './journal.js';
import type { FileProps, PeriodProps } from './kit.js';
import { OverviewView } from './overview.js';
import { AttentionView } from './attention.js';
import { TestResultsView } from './test-results.js';
import { attentionMock, journalMock, overviewMock, studentMock, testMock } from './results-mock.js';
import { StudentResultsView } from './student.js';

const meta: Meta = { title: 'miniapp/Natijalar/MR-01…05 (T-214)' };
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;
const file: FileProps = { busy: false, onSend: noop };

function usePeriod(initial: Span): PeriodProps {
  const [span, setSpan] = useState<Span>(initial);
  const [day, setDay] = useState(DAY.today);
  return { ...PERIOD, ...DAY, span, onSpan: setSpan, day, onDay: setDay };
}

const DAY = { day: '2026-12-10', today: '2026-12-10', onDay: noop };
const PERIOD: PeriodProps = {
  period: '2026-12',
  current: '2026-12',
  span: 1,
  onSpan: noop,
  onStep: noop,
  ...DAY,
};

function Overview({ span = 1 }: { span?: Span }) {
  const [by, setBy] = useState<OverviewBy>('group');
  return (
    <OverviewView
      data={{ ...overviewMock, by }}
      attention={attentionMock}
      by={by}
      onBy={setBy}
      period={usePeriod(span)}
      file={file}
      onGroup={noop}
      onAttention={noop}
    />
  );
}

export const MR01_Overview: Story = { tags: ['primary'], render: () => <Overview /> };
/** T-238: kunlik — sana tanlovi bilan. */
export const MR01_Day: Story = { render: () => <Overview span={0} /> };
export const MR01_Empty: Story = {
  render: () => (
    <OverviewView
      data={{ ...overviewMock, rows: [] }}
      attention={undefined}
      by="group"
      onBy={noop}
      period={PERIOD}
      file={file}
      onGroup={noop}
      onAttention={noop}
    />
  ),
};
/** T-219: ustoz — oʻz guruhlari, 3 raqam va eʼtibor soni; kesimsiz. */
export const MR01_Teacher: Story = {
  render: () => (
    <OverviewView
      by="group"
      data={overviewMock}
      attention={attentionMock}
      period={PERIOD}
      file={file}
      onGroup={noop}
      onAttention={noop}
    />
  ),
};
export const MR02_Journal: Story = {
  render: () => (
    <JournalView data={journalMock} period={PERIOD} file={file} onStudent={noop} onTest={noop} />
  ),
};
export const MR03_Student: Story = {
  render: () => <StudentResultsView data={studentMock} period={PERIOD} file={file} />,
};
export const MR04_Test: Story = {
  render: () => <TestResultsView data={testMock} file={file} onStudent={noop} />,
};
export const MR05_Attention: Story = {
  render: () => <AttentionView data={attentionMock} period={PERIOD} file={file} onStudent={noop} />,
};
export const MR05_AttentionNone: Story = {
  render: () => (
    <AttentionView
      data={{ ...attentionMock, rows: [] }}
      period={PERIOD}
      file={file}
      onStudent={noop}
    />
  ),
};
export const Busy: Story = {
  render: () => (
    <JournalView
      data={journalMock}
      period={PERIOD}
      file={{ ...file, busy: true }}
      onStudent={noop}
      onTest={noop}
    />
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
