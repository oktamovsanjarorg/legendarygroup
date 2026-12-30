import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ROSTER_START, type RosterFilters, rosterView } from '../../data/student-roster.js';
import { STAFF_TABS, TabRoot } from '../story-kit.js';
import { ROSTER, ROSTER_ABSENT, ROSTER_DEBTS, ROSTER_FANS } from './roster-mock.js';
import { StudentListView, type StudentListViewProps } from './student-list.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Xodim/MS-04 Oʻquvchilar' };
export default meta;
type Story = StoryObj<typeof meta>;

function Page({
  start,
  ...over
}: Partial<StudentListViewProps> & { start?: Partial<RosterFilters> }) {
  const [filters, setFilters] = useState<RosterFilters>({ ...ROSTER_START, ...start });
  const input = {
    students: ROSTER,
    debts: ROSTER_DEBTS,
    byPhone: new Set<string>(),
    fans: ROSTER_FANS,
  };
  return (
    <TabRoot active="/staff/search" tabs={STAFF_TABS}>
      <StudentListView
        filters={filters}
        view={rosterView(input, filters)}
        fans={ROSTER_FANS}
        debts={ROSTER_DEBTS}
        onDebts={noop}
        absent={ROSTER_ABSENT}
        counts={{ active: ROSTER.length, archived: 36 }}
        elsewhere={0}
        refreshing={false}
        onOpen={noop}
        onNew={noop}
        onInvite={noop}
        {...over}
        onFilters={setFilters}
      />
    </TabRoot>
  );
}

/** Uzun guruh nomi, koʻp guruhli va juda uzun ismli oʻquvchi ham shu yerda. */
export const MS04_List: Story = { tags: ['primary'], render: () => <Page /> };
export const MS04_Parentless: Story = { render: () => <Page start={{ marks: ['noParent'] }} /> };
export const MS04_Phone: Story = { render: () => <Page start={{ q: '93 555' }} /> };
export const MS04_InArchive: Story = {
  render: () => <Page start={{ q: 'Rustamov' }} elsewhere={2} />,
};
export const MS04_NotFound: Story = { render: () => <Page start={{ q: 'Rustamov' }} /> };
export const MS04_Loading: Story = { render: () => <Page view={undefined} debts="loading" /> };
export const MS04_DebtsFailed: Story = { render: () => <Page debts="failed" /> };
