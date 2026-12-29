import type { Meta, StoryObj } from '@storybook/react-vite';
import { AttendanceRow, type AttendanceMark } from './attendance-row.js';

const meta: Meta = { title: 'ui-tg/AttendanceRow', tags: ['autodocs'] };
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;
const cell = (v: string) => (
  <span className="grid h-[42px] w-[46px] place-items-center rounded-xl border border-primary font-semibold text-link">
    {v}
  </span>
);
const row = (name: string, mark: AttendanceMark, note?: string, field?: React.ReactNode) => (
  <AttendanceRow
    name={name}
    mark={mark}
    note={note}
    field={field}
    onToggle={noop}
    onName={noop}
    nameHint="izoh yozish"
  />
);
const list = (rows: React.ReactNode) => (
  <ul className="overflow-hidden rounded-xl bg-bg">{rows}</ul>
);

export const Present: Story = {
  render: () => list(row('Jasur Normatov', { kind: 'present' }, undefined, cell('90'))),
};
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
  render: () =>
    list(row('Bobur Karimov', { kind: 'late', minutes: 10 }, '10 daqiqa kechikdi', cell('75'))),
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
/** BR-30: davomat yopilgan — belgilar och rangda, bosilmaydi. */
export const Locked: Story = {
  render: () =>
    list(
      <>
        <AttendanceRow name="Ali Valiyev" mark={{ kind: 'present' }} locked onToggle={noop} />
        <AttendanceRow name="Vali Aliyev" mark={{ kind: 'absent' }} locked onToggle={noop} />
        <AttendanceRow
          name="Malika Ahmedova"
          mark={{ kind: 'present' }}
          locked
          unmarked
          onToggle={noop}
        />
      </>,
    ),
};
