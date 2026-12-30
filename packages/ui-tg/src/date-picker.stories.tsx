import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DatePicker } from './date-picker.js';
import { MonthSwitch } from './month-switch.js';

const meta = { title: 'ui-tg/DatePicker' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Picker() {
  const [value, setValue] = useState('2026-12-14');
  return (
    <div className="p-3.5">
      <DatePicker
        value={value}
        mark="2026-12-01"
        min="2020-01-01"
        max="2026-12-26"
        onChange={setValue}
      />
    </div>
  );
}

export const Default: Story = { render: () => <Picker /> };
export const Month: Story = {
  render: () => (
    <div className="flex justify-end p-3.5">
      <MonthSwitch
        label="Dekabr"
        prevLabel="Oldingi oy"
        nextLabel="Keyingi oy"
        nextDisabled
        onStep={() => undefined}
      />
    </div>
  ),
};
