import type { Meta, StoryObj } from '@storybook/react-vite';
import { draftOf, myChat, TODAY } from './chat-mock.js';
import { MyChatView } from './mine.js';

const meta: Meta = { title: 'miniapp/Xabarlar — ota-ona va oʻquvchi (T-562)' };
export default meta;
type Story = StoryObj<typeof meta>;
const base = { today: TODAY, draft: draftOf(), viewOnly: false };

export const MG12_Mine: Story = {
  tags: ['primary'],
  render: () => <MyChatView {...base} chat={myChat} role="guardian" />,
};
export const MSTU05_Empty: Story = {
  render: () => <MyChatView {...base} chat={{ items: [] }} role="student" />,
};
export const MG12_ViewOnly: Story = {
  render: () => <MyChatView {...base} chat={myChat} role="guardian" viewOnly />,
};
