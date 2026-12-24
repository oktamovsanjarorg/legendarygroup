import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { LeaveInput, StudentManage } from '../../data/staff-student.js';
import { must } from '../story-kit.js';
import { LeaveView } from './leave.js';
import { GUARDIANS, STUDENTS } from './mock.js';
import { StudentCardView } from './student-card.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Xodim/MS-05 Boshqaruv (T-144)' };
export default meta;
type Story = StoryObj<typeof meta>;

const s = must(STUDENTS[0]);
const card = (m: StudentManage, onDelete?: () => void) => (
  <StudentCardView
    s={s}
    guardians={GUARDIANS}
    onPay={m.archived ? undefined : noop}
    onResults={noop}
    manage={{
      m,
      busy: false,
      onOpen: noop,
      onEnroll: noop,
      onLeave: noop,
      today: '2026-11-24',
      onArchive: noop,
      onRestore: noop,
      ...(onDelete && { onDelete }),
    }}
  />
);

export const MS05_InGroup: Story = {
  tags: ['primary'],
  render: () =>
    card({
      groups: s.groups.map((name, i) => ({ enrollmentId: `e${i}`, name, text: '01.09.2026 dan' })),
      past: [{ enrollmentId: 'p1', name: 'Ingliz A1', text: '01.02.2026 dan · koʻchirilgan' }],
      leaveFrom: '2026-09-01',
      canArchive: false,
      archived: false,
    }),
};
export const MS05_CanArchive: Story = {
  render: () => card({ groups: [], past: [], leaveFrom: null, canArchive: true, archived: false }),
};
export const MS05_Archived: Story = {
  render: () => card({ groups: [], past: [], leaveFrom: null, canArchive: true, archived: true }),
};
/** Q-124: Director — arxivdagi o'quvchini butunlay o'chirish (ogohlantirish oynasi bilan). */
export const MS05_ArchivedDirector: Story = {
  render: () =>
    card({ groups: [], past: [], leaveFrom: null, canArchive: true, archived: true }, noop),
};

function Leave() {
  const [v, setV] = useState<LeaveInput>({ endDate: '2026-11-22', reason: 'left', note: null });
  return (
    <LeaveView
      student={s.name}
      group={s.groups[0] ?? ''}
      minDate="2026-09-01"
      value={v}
      saving={false}
      onChange={setV}
      onSave={noop}
      onRemove={noop}
    />
  );
}
export const MS05a_Leave: Story = { render: () => <Leave /> };
