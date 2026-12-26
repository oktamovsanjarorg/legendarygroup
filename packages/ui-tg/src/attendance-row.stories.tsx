import type { Meta, StoryObj } from '@storybook/react-vite';
import { AttendanceRow, type AttendanceMark } from './attendance-row.js';

const meta: Meta = { title: 'ui-tg/AttendanceRow', tags: ['autodocs'] };
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;
const row = (name: string, mark: AttendanceMark, note?: string) => (
  <AttendanceRow name={name} mark={mark} note={note} onToggle={noop} />
);
const list = (rows: React.ReactNode) => (
  <ul className="overflow-hidden rounded-xl bg-bg">{rows}</ul>
);

export const Present: Story = { render: () => list(row('Jasur Normatov', { kind: 'present' })) };
export const Absent: Story = {
  render: () => list(row('Malika Ahmedova', { kind: 'absent' }, 'Sababi aytilmagan')),
};
export const AbsentWithReason: Story = {
  render: () =>
    list(
      row('Malika Ahmedova', { kind: 'absent' }, 'Kasal, onasi aytdi · Oilaviy sabab, oʻzi aytdi'),
    ),
};
export const Late: Story = {
  render: () => list(row('Bobur Karimov', { kind: 'late', minutes: 10 }, '10 daqiqa')),
};
export const Excused: Story = {
  render: () =>
    list(row('Jasur Normatov', { kind: 'excused' }, 'Oldindan aytilgan: shamollab qoldi')),
};
export const LongName: Story = {
  render: () => list(row('Abdurahmonova Muxlisaxon Abdumalikovna', { kind: 'present' })),
};
export const Disabled: Story = {
  render: () =>
    list(
      <AttendanceRow name="Malika Ahmedova" mark={{ kind: 'present' }} disabled onToggle={noop} />,
    ),
};
