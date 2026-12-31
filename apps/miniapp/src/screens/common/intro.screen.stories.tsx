import type { Meta, StoryObj } from '@storybook/react-vite';
import { IntroView } from './intro.js';

const meta: Meta = { title: 'miniapp/Umumiy/C-06 Tanishtiruv' };
export default meta;
type Story = StoryObj<typeof meta>;

export const Teacher: Story = {
  tags: ['primary'],
  render: () => <IntroView kind="teacher" onDone={() => undefined} />,
};
export const Guardian: Story = {
  render: () => <IntroView kind="guardian" onDone={() => undefined} />,
};
export const Staff: Story = { render: () => <IntroView kind="staff" onDone={() => undefined} /> };
