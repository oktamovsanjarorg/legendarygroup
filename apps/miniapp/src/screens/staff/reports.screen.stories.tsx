import { REPORT_TYPES } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { reportViews } from '../../data/staff-reports.js';
import { attendanceReport, revenueReport } from './reports-mock.js';
import { ReportDetailView, ReportsMenuView } from './reports.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Xodim/MS-29, MS-30 Hisobot va prognoz' };
export default meta;
type Story = StoryObj<typeof meta>;

const common = {
  file: { busy: false, onSend: noop },
  onStudent: noop,
  onGroupBy: noop,
};

export const MS29_Menu: Story = {
  render: () => <ReportsMenuView types={REPORT_TYPES} onOpen={noop} />,
};
export const MS29_Revenue: Story = {
  render: () => (
    <ReportDetailView
      {...common}
      type="revenue"
      view={reportViews.revenueView(revenueReport)}
      groups={['group', 'teacher', 'subject', 'place']}
      groupBy="group"
      period={null}
    />
  ),
};
export const MS29_Attendance: Story = {
  render: () => (
    <ReportDetailView
      {...common}
      type="attendance"
      view={reportViews.attendanceView(attendanceReport)}
      groups={['group', 'teacher']}
      groupBy="group"
      period={{ value: '2026-11', current: '2026-11', onStep: noop }}
    />
  ),
};
