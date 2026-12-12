import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { stateStories } from '../story-kit.js';
import { thread, threadRows } from './chat-mock.js';
import { ChatNewView } from './new.js';
import { ChatThreadView } from './thread.js';
import { ChatThreadsView } from './threads.js';

const meta: Meta = { title: 'miniapp/Xabarlar (ADR 0012)' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;
const DAYS = { today: '2026-12-12', yesterday: '2026-12-11' };

export const MS37_List: Story = {
  tags: ['primary'],
  render: () => (
    <ChatThreadsView
      items={threadRows}
      filter="all"
      q=""
      today={DAYS.today}
      onFilter={noop}
      onQ={noop}
      onOpen={noop}
      onNew={noop}
    />
  ),
};
export const MS37_Empty: Story = {
  render: () => (
    <ChatThreadsView
      items={[]}
      filter="waiting"
      q=""
      today={DAYS.today}
      onFilter={noop}
      onQ={noop}
      onOpen={noop}
      onNew={noop}
    />
  ),
};
export const MS37_New: Story = {
  render: () => (
    <ChatNewView q="ali" people={threadRows} loading={false} onQ={noop} onPick={noop} />
  ),
};
export const MS38_Thread: Story = {
  tags: ['primary'],
  render: function Render() {
    const [text, setText] = useState('');
    return (
      <ChatThreadView
        thread={thread}
        text={text}
        busy={false}
        {...DAYS}
        onText={setText}
        onSend={noop}
        onHandled={noop}
        onCard={noop}
      />
    );
  },
};
export const MS38_Unreachable: Story = {
  render: () => (
    <ChatThreadView
      thread={{ ...thread, person: { ...thread.person, reachable: false } }}
      text=""
      busy={false}
      {...DAYS}
      onText={noop}
      onSend={noop}
      onHandled={noop}
    />
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
