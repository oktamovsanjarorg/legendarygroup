import type { DebtorItem } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { stateStories } from '../story-kit.js';
import { ALL_DEBTORS, type DebtorFilter } from '../../data/staff-debtors.js';
import { DebtorsView } from './debtors.js';
import { RemindAllView, RemindDoneView } from './remind-all.js';

const meta: Meta = { title: 'miniapp/Xodim/MS-08 Qarzdorlar (T-132)' };
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;
const base: DebtorItem = {
  id: 'd1',
  name: 'Aliyev Jasur',
  code: 'LG-10001',
  group: 'IELTS 7.0',
  debt: '1300000',
  overdueDays: 34,
  lastPayment: null,
  reminders: 2,
  critical: true,
  guardian: { name: 'Aliyeva Nodira', phone: '+998901234567' },
  canRemind: true,
  remindedToday: false,
  receiptPending: false,
  archived: false,
};
const ITEMS: DebtorItem[] = [
  base,
  {
    ...base,
    id: 'd2',
    name: 'Gʻaniyeva Shahzoda',
    debt: '600000',
    overdueDays: 5,
    critical: false,
    remindedToday: true,
    receiptPending: true,
  },
  { ...base, id: 'd3', name: 'Toʻrayev Bek', overdueDays: 0, critical: false, canRemind: false },
];

function Flow({ items, desk }: { desk?: { openId: string | undefined }; items: DebtorItem[] }) {
  const [filter, setFilter] = useState<DebtorFilter>(ALL_DEBTORS);
  return (
    <DebtorsView
      data={{
        items,
        total: items.length ? 3_200_000n : 0n,
        count: items.length,
        unreachable: items.filter((d) => !d.canRemind).length,
        buckets: { all: items.length, d0_7: items.length ? 2 : 0, d8_30: 0, d30: 1 },
      }}
      filter={filter}
      canPay
      remind={{ count: 1, already: 1 }}
      desk={desk}
      onFilter={setFilter}
      onCard={noop}
      onPay={noop}
      onRemind={noop}
      onRemindAll={noop}
    />
  );
}

const text =
  'Assalomu alaykum! Aliyev Jasurning 1 300 000 soʻm toʻlovi kutilmoqda, muddati 28-dekabr edi. Toʻlagan boʻlsangiz, chekni ilovadan yuboring.';
const preview = {
  items: [
    {
      studentId: 'd1',
      name: 'Aliyev Jasur',
      guardian: 'Aliyeva Nodira',
      debt: '1300000',
      receiptPending: true,
      text,
    },
    {
      studentId: 'd4',
      name: 'Saidova Gulnoza',
      guardian: 'Saidov Anvar',
      debt: '400000',
      receiptPending: false,
      text,
    },
  ],
  remindedToday: 1,
};
const Page = ({ children }: { children: React.ReactNode }) => (
  <main className="flex flex-col gap-3 bg-surface p-4">{children}</main>
);
export const MS08_RemindAll: Story = {
  render: () => (
    <Page>
      <RemindAllView preview={preview} sending={false} onSend={noop} />
    </Page>
  ),
};
export const MS08_RemindDone: Story = {
  render: () => (
    <Page>
      <RemindDoneView result={{ sent: 2, skipped: 1 }} onClose={noop} />
    </Page>
  ),
};

export const MS08_List: Story = { tags: ['primary'], render: () => <Flow items={ITEMS} /> };
/** Kompyuter (≥ 900 px): botda yoʻqlar oʻng ustunda, eslatma — qatorning oʻzida. */
export const MS08_Desk: Story = {
  render: () => <Flow items={ITEMS} desk={{ openId: undefined }} />,
};
export const MS08_Empty: Story = { render: () => <Flow items={[]} /> };
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
