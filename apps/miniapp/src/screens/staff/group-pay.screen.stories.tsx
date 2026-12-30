import type { Meta, StoryObj } from '@storybook/react-vite';
import type { GroupPay, GroupPayRow } from '../../data/group-pay.js';
import { OfflineFrame, stateStories } from '../story-kit.js';
import { GroupPayView, type GroupPayViewProps } from './group-pay.js';

const noop = () => undefined;
const row = (name: string, over: Partial<GroupPayRow>): GroupPayRow => ({
  studentId: name,
  name,
  code: 10001,
  due: 800_000n,
  paid: 0n,
  status: 'unpaid',
  toClose: 0n,
  olderDebt: 0n,
  debtPeriods: [],
  otherDebt: 0n,
  advance: 0n,
  paidUntil: null,
  overdueDays: 0,
  ...over,
});
const PAID = { status: 'paid', paid: 800_000n, paidUntil: '2026-12-31' } as const;
const DATA: GroupPay = {
  unpaid: [
    row('Hakimov Doston', { toClose: 800_000n, overdueDays: 16 }),
    row('Saidova Gulnoza', { status: 'partial', paid: 400_000n, toClose: 400_000n }),
    row('Toshmatova Dilnura', {
      toClose: 1_600_000n,
      olderDebt: 800_000n,
      debtPeriods: ['2026-11', '2026-12'],
    }),
  ],
  paid: [
    row('Abdurahmonov Muhammadamin', PAID),
    row('Ergasheva Zilola', { ...PAID, paidUntil: '2027-01-31', advance: 800_000n }),
  ],
  noBill: [row('Jasur Qodirov', { status: 'none', due: 0n, advance: 400_000n })],
  paidCount: 2,
  billedCount: 5,
  collected: 6_800_000n,
};
const props: GroupPayViewProps = {
  groups: [
    { id: 'g1', name: '10-B' },
    { id: 'g2', name: '9-A' },
    { id: 'g3', name: 'Kimyo' },
  ],
  groupId: 'g1',
  onGroup: noop,
  period: '2026-12',
  today: '2026-12-26',
  onStep: noop,
  data: DATA,
  query: '',
  found: null,
  onQuery: noop,
  onPay: noop,
  onPaid: noop,
  onAhead: noop,
};

const meta: Meta = { title: 'miniapp/Xodim/T-560 Toʻlovlar' };
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { tags: ['primary'], render: () => <GroupPayView {...props} /> };
export const Empty: Story = {
  render: () => (
    <GroupPayView
      {...props}
      data={{ unpaid: [], paid: [], noBill: [], paidCount: 0, billedCount: 0, collected: 0n }}
    />
  ),
};
export const NotFound: Story = {
  render: () => <GroupPayView {...props} query="Zzz" found={[]} />,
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
