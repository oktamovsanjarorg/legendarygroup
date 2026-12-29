import type { GuardianHome } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { OfflineFrame, stateStories } from '../story-kit.js';
import { CHILDREN, RESULTS } from './mock.js';
import { SimpleHomeView } from './simple-home.js';

const noop = () => undefined;
const HOME: GuardianHome = {
  studentId: 'c1',
  attention: [
    { kind: 'debt', amount: '450000', dueDate: '2026-12-20' },
    { kind: 'absent_today', groupName: 'IELTS-1' },
    { kind: 'new_result', testId: 't', title: 'Mock IELTS — Reading', percent: 83 },
    { kind: 'center_reply', at: '2026-12-17T09:00:00Z', text: 'Ertaga dars 15:00 da' },
  ],
  lastTest: {
    testId: 't',
    title: 'Mock IELTS — Reading',
    date: '2026-12-16',
    percent: 83,
    groupAverage: 71,
  },
};
const base = {
  items: CHILDREN,
  selected: 'c1',
  results: RESULTS,
  onSelect: noop,
  onPay: noop,
  onChat: noop,
  onAbsence: noop,
  onCharts: noop,
  onResult: noop,
  nowMs: Date.parse('2026-12-26T16:40:00+05:00'),
};

const PAID = {
  tone: 'success',
  title: 'Dekabr toʻlangan',
  hint: '31.12.2026 gacha · chekni koʻrish',
  state: '31.12.2026 gacha',
  paymentId: 'p1',
  receiptNumber: 'LG-2026-000123',
} as const;

const meta: Meta = { title: 'miniapp/Ota-ona/MG-01 Asosiy (T-260 Diqqat)' };
export default meta;
type Story = StoryObj<typeof meta>;

/** T-260: Diqqat kartasi (4 band) va oxirgi test oʻrtachaga nisbatan. */
export const Attention: Story = {
  tags: ['primary'],
  render: () => <SimpleHomeView {...base} home={HOME} />,
};
/** T-535: farzandga test berildi — ishlagan-ishlamagani koʻrinadi. */
export const TestGiven: Story = {
  tags: ['primary'],
  render: () => (
    <SimpleHomeView
      {...base}
      home={{
        ...HOME,
        attention: [],
        assignedTests: [
          {
            testId: 'a1',
            title: '5-mavzu: kasrlar',
            questionCount: 20,
            closesAt: '2026-12-26T15:00:00Z',
            status: 'not_started',
          },
          {
            testId: 'a2',
            title: 'DTM sinov',
            questionCount: 90,
            closesAt: null,
            status: 'done',
          },
        ],
      }}
    />
  ),
};
/** Diqqat yoʻq — karta chiqmaydi. */
export const Calm: Story = {
  render: () => <SimpleHomeView {...base} home={{ ...HOME, attention: [] }} />,
};
/** T-529: «Dekabr toʻlangan» (bosilsa chek). */
export const Paid: Story = {
  render: () => (
    <SimpleHomeView
      {...base}
      items={CHILDREN.map((c) => ({ ...c, debt: 0n, paid: PAID }))}
      onReceipt={noop}
    />
  ),
};
export const Empty: Story = { render: () => <SimpleHomeView {...base} items={[]} home={HOME} /> };
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      <SimpleHomeView {...base} home={HOME} />
    </OfflineFrame>
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
