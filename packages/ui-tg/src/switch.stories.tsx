import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Switch } from './switch.js';

const meta = { title: 'ui-tg/Switch' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Demo({ start }: { start: boolean }) {
  const [on, setOn] = useState(start);
  return <Switch on={on} label="Kechikdi: ota-ona" onChange={setOn} />;
}

export const On: Story = { render: () => <Demo start /> };
export const Off: Story = { render: () => <Demo start={false} /> };
export const Disabled: Story = {
  render: () => <Switch on label="Kechikdi: ota-ona" disabled onChange={() => undefined} />,
};
