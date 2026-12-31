import type { Meta, StoryObj } from '@storybook/react-vite';
import { emptyExpense } from '../../data/staff-finance.js';
import { stateStories } from '../story-kit.js';
import { ExpenseView } from './expense.js';
import { FinanceView } from './finance.js';
import { LinkStudentView } from './link-requests.js';
import { expense, linkReq, pnl, studentRow } from './work-mock.js';

const meta: Meta = { title: 'miniapp/Xodim/Ish ekranlari (T-135…T-156)' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;

export const MS11_Link: Story = {
  tags: ['primary'],
  render: () => (
    <LinkStudentView
      req={linkReq}
      query="Ali"
      found={[studentRow]}
      saving={false}
      onQuery={noop}
      onSave={noop}
      onReject={noop}
    />
  ),
};
export const MS27_Finance: Story = {
  render: () => (
    <FinanceView
      pnl={pnl}
      period="2026-11"
      today="2026-11-24"
      links={[]}
      expenses={[expense]}
      onPeriod={noop}
      onAdd={noop}
      onExpense={noop}
    />
  ),
};
export const MS18_Expense: Story = {
  render: () => (
    <ExpenseView
      title="Yangi xarajat"
      today="2026-11-24"
      form={emptyExpense('2026-11-24')}
      saving={false}
      file={{ kind: 'empty' }}
      onPickFile={noop}
      onForm={noop}
      onSave={noop}
    />
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
