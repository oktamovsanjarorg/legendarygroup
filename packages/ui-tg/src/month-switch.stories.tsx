import type { Meta, StoryObj } from '@storybook/react-vite';
import { MonthSwitch } from './month-switch.js';

const meta: Meta<typeof MonthSwitch> = {
  title: 'ui-tg/MonthSwitch',
  component: MonthSwitch,
  args: { prevLabel: 'Oldingi', nextLabel: 'Keyingi', onStep: () => undefined },
  render: (args) => (
    <div className="flex justify-end p-3.5">
      <MonthSwitch {...args} />
    </div>
  ),
};
export default meta;
type Story = StoryObj<typeof meta>;

export const Month: Story = { args: { label: 'Dekabr', nextDisabled: true } };
export const Week: Story = { args: { label: '28-dek – 3-yan' } };
