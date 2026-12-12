import type { Meta, StoryObj } from '@storybook/react-vite';
import { myChat } from './chat-mock.js';
import { MyChatView } from './mine.js';

const meta: Meta = { title: 'miniapp/Xabarlar — ota-ona va oʻquvchi (ADR 0012)' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;
const DAYS = { today: '2026-12-12', yesterday: '2026-12-11' };

export const MG12_Mine: Story = {
  tags: ['primary'],
  render: () => (
    <MyChatView
      chat={myChat}
      role="guardian"
      text=""
      busy={false}
      {...DAYS}
      onText={noop}
      onSend={noop}
    />
  ),
};
export const MSTU05_Empty: Story = {
  render: () => (
    <MyChatView
      chat={{ items: [] }}
      role="student"
      text=""
      busy={false}
      {...DAYS}
      onText={noop}
      onSend={noop}
    />
  ),
};
