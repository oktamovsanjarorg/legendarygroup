import type { Meta, StoryObj } from '@storybook/react-vite';
import type { GroupPay } from '../../data/group-pay.js';
import { OfflineFrame, stateStories } from '../story-kit.js';
import { GroupPayView, type GroupPayViewProps } from './group-pay.js';

const noop = () => undefined;
const DATA: GroupPay = {
  rows: [
    {
      studentId: 's1',
      name: 'Aziza Karimova',
      code: 10001,
      due: 400_000n,
      paid: 400_000n,
      status: 'paid',
      toClose: 0n,
      olderDebt: 0n,
      debtPeriods: [],
      otherDebt: 0n,
      advance: 0n,
    },
    {
      studentId: 's2',
      name: 'Bobur Saidov',
      code: 10002,
      due: 400_000n,
      paid: 150_000n,
      status: 'partial',
      toClose: 250_000n,
      olderDebt: 0n,
      debtPeriods: [],
      otherDebt: 0n,
      advance: 0n,
    },
    {
      studentId: 's3',
      name: 'Dilnura Toshmatova',
      code: 10003,
      due: 400_000n,
      paid: 0n,
      status: 'unpaid',
      toClose: 800_000n,
      olderDebt: 400_000n,
      debtPeriods: ['2026-10', '2026-11'],
      otherDebt: 0n,
      advance: 0n,
    },
    {
      studentId: 's4',
      name: 'Jasur Qodirov',
      code: 10004,
      due: 0n,
      paid: 0n,
      status: 'none',
      toClose: 0n,
      olderDebt: 0n,
      debtPeriods: [],
      otherDebt: 0n,
      advance: 400_000n,
    },
  ],
  paidCount: 1,
  billedCount: 3,
  debtorCount: 2,
  collected: 28_800_000n,
};
const props: GroupPayViewProps = {
  groups: [
    { id: 'g1', name: '3-DEKABR' },
    { id: 'g2', name: 'A+ guruh' },
  ],
  groupId: 'g1',
  onGroup: noop,
  period: '2026-12',
  current: '2026-12',
  onStep: noop,
  method: 'cash',
  onMethod: noop,
  data: DATA,
  busyIds: new Set(),
  onPay: noop,
  onOther: noop,
  onOpen: noop,
  onSearch: noop,
};

const meta: Meta = { title: 'miniapp/Xodim/T-225 Toʻlovlar (guruh)' };
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { tags: ['primary'], render: () => <GroupPayView {...props} /> };
export const Empty: Story = {
  render: () => (
    <GroupPayView
      {...props}
      data={{ rows: [], paidCount: 0, billedCount: 0, debtorCount: 0, collected: 0n }}
    />
  ),
};
export const Paying: Story = {
  render: () => <GroupPayView {...props} busyIds={new Set(['s3'])} />,
};
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      <GroupPayView {...props} />
    </OfflineFrame>
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
