import type { Meta, StoryObj } from '@storybook/react-vite';
import { myChat } from './chat-mock.js';
import { MyChatView } from './mine.js';

const meta: Meta = { title: 'miniapp/Xabarlar — ota-ona va oʻquvchi (ADR 0012)' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;
const TODAY = '2026-12-12';

export const MG12_Mine: Story = {
  tags: ['primary'],
  render: () => (
    <MyChatView
      chat={myChat}
      role="guardian"
      text=""
      busy={false}
      today={TODAY}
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
      today={TODAY}
      onText={noop}
      onSend={noop}
    />
  ),
};
