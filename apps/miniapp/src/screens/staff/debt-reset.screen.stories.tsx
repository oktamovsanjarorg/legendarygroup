import type { DebtWriteOffPreview } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { DebtResetView } from './debt-reset.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Xodim/MS-36 Hisobni noldan boshlash' };
export default meta;
type Story = StoryObj<typeof meta>;

const PREVIEW: DebtWriteOffPreview = {
  throughPeriod: '2026-11',
  studentCount: 2,
  total: '1300000',
  periods: [
    { period: '2026-10', studentCount: 1, amount: '500000' },
    { period: '2026-11', studentCount: 2, amount: '800000' },
  ],
  students: [
    {
      studentId: '01900000-0000-7000-8000-0000000000a1',
      fullName: 'Aliyev Aziz',
      amount: '900000',
    },
    {
      studentId: '01900000-0000-7000-8000-0000000000a2',
      fullName: 'Karimova Dilnoza',
      amount: '400000',
    },
  ],
};
const EMPTY: DebtWriteOffPreview = {
  ...PREVIEW,
  studentCount: 0,
  total: '0',
  periods: [],
  students: [],
};
const base = { period: '2026-11', current: '2026-12', onStep: noop, busy: false, onSubmit: noop };

export const MS36_Preview: Story = {
  tags: ['primary'],
  render: () => <DebtResetView {...base} preview={PREVIEW} done={null} />,
};

/** T-527: joriy oy ham tanlangan — alohida ogohlantirish. */
export const MS36_CurrentMonth: Story = {
  render: () => <DebtResetView {...base} current="2026-11" preview={PREVIEW} done={null} />,
};

export const MS36_Done: Story = {
  render: () => (
    <DebtResetView {...base} preview={EMPTY} done={{ studentCount: 2, total: '1300000' }} />
  ),
};

export const MS36_Empty: Story = {
  render: () => <DebtResetView {...base} preview={EMPTY} done={null} />,
};
