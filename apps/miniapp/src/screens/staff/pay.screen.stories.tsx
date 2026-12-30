import type { Meta, StoryObj } from '@storybook/react-vite';
import { BottomSheet } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import { OfflineFrame, stateStories } from '../story-kit.js';
import { StartDayView } from './pay-dates.js';
import { debtPreview, JAN } from './pay-mock.js';
import { type PayMethod, PayDoneView, PayView, type PayViewProps } from './pay.js';
import { PaidStudentView } from './paid-student.js';

const noop = () => undefined;
const TODAY = '2026-12-26';
const meta: Meta = { title: 'miniapp/Xodim/MS-07 Toʻlov oynasi' };
export default meta;
type Story = StoryObj<typeof meta>;

const sheet = (children: ReactNode) => (
  <BottomSheet label="Toʻlov" onClose={noop} cards>
    {children}
  </BottomSheet>
);
const STARTS = [{ id: 'e1', group: '10-B matematika', startDate: '2026-11-03', fixed: false }];
const STUDENT = { name: 'Hakimov Doston', group: '10-B matematika' };

function Pay(over: Partial<PayViewProps>) {
  const [own, setOwn] = useState({ amount: 650_000n as bigint | null, typed: false });
  const [method, setMethod] = useState<PayMethod>('cash');
  return (
    <PayView
      student={STUDENT}
      today={TODAY}
      preview={debtPreview()}
      {...own}
      method={method}
      day={TODAY}
      starts={STARTS}
      saving={false}
      stale={false}
      checking={false}
      onAmount={(amount, typed) => setOwn({ amount, typed })}
      onMethod={setMethod}
      onDay={noop}
      onStart={noop}
      onSave={noop}
      {...over}
    />
  );
}

export const MS07_Pay: Story = { tags: ['primary'], render: () => sheet(<Pay />) };
export const MS07_StartFixed: Story = {
  render: () => sheet(<Pay starts={[{ ...STARTS[0]!, startDate: '2026-12-14', fixed: true }]} />),
};
export const MS07_NoDebt: Story = {
  render: () => sheet(<Pay amount={null} preview={debtPreview({ debt: 0n, months: [JAN] })} />),
};
export const MS07_Saving: Story = { render: () => sheet(<Pay saving />) };
export const MS07_StartDay: Story = {
  render: () =>
    sheet(
      <StartDayView
        name={STUDENT.name}
        today={TODAY}
        min="2020-01-01"
        max={TODAY}
        written="2026-12-01"
        value="2026-12-14"
        result={{
          months: [{ period: '2026-12', before: '800000', after: '492000' }],
          debt: { before: '800000', after: '492000' },
          advance: { before: '0', after: '0' },
          repriced: false,
        }}
        counting={false}
        saving={false}
        lessons={8}
        transferred={false}
        notice={null}
        onChange={noop}
        onSave={noop}
      />,
    ),
};
export const MS07_Paid: Story = {
  render: () =>
    sheet(
      <PaidStudentView
        student={STUDENT}
        today={TODAY}
        preview={debtPreview({ debt: 0n, paidUntil: '2026-12-31', months: [JAN] })}
        starts={STARTS}
        payments={[]}
        onStart={noop}
        onOpen={noop}
        onPrepay={noop}
      />,
    ),
};
export const MS07_Done: Story = {
  render: () =>
    sheet(
      <PayDoneView
        title={STUDENT.name}
        receipt="LG-2026-000123"
        onReceipt={noop}
        onFinish={noop}
      />,
    ),
};
/** Ota-ona ulanmagan — chek oʻquvchining oʻziga. */
export const MS07_DoneStudent: Story = {
  render: () =>
    sheet(
      <PayDoneView
        title={STUDENT.name}
        receipt="LG-2026-000123"
        notified={0}
        toStudent
        onReceipt={noop}
        onFinish={noop}
      />,
    ),
};
export const Offline: Story = { render: () => <OfflineFrame>{sheet(<Pay />)}</OfflineFrame> };
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
