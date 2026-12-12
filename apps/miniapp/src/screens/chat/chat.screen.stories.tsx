import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { stateStories } from '../story-kit.js';
import { thread, threadRows } from './chat-mock.js';
import { ChatNewView } from './new.js';
import { ChatPick, ChatThreadView } from './thread.js';
import { ChatThreadsView } from './threads.js';

const meta: Meta = { title: 'miniapp/Xabarlar (ADR 0012)' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;
const TODAY = '2026-12-12';

function List({ empty = false }: { empty?: boolean }) {
  return (
    <ChatThreadsView
      items={empty ? [] : threadRows}
      filter={empty ? 'waiting' : 'all'}
      q=""
      today={TODAY}
      onFilter={noop}
      onQ={noop}
      onOpen={noop}
      onNew={noop}
    />
  );
}

function Thread({ reachable = true }: { reachable?: boolean }) {
  const [text, setText] = useState('');
  return (
    <ChatThreadView
      thread={{ ...thread, person: { ...thread.person, reachable } }}
      text={text}
      busy={false}
      today={TODAY}
      onText={setText}
      onSend={() => setText('')}
      onHandled={noop}
      onCard={noop}
    />
  );
}

export const MS37_List: Story = { tags: ['primary'], render: () => <List /> };
export const MS37_Empty: Story = { render: () => <List empty /> };
export const MS37_New: Story = {
  render: () => (
    <ChatNewView q="ali" people={threadRows} loading={false} onQ={noop} onPick={noop} />
  ),
};
export const MS38_Thread: Story = { tags: ['primary'], render: () => <Thread /> };
export const MS38_Unreachable: Story = { render: () => <Thread reachable={false} /> };
export const MS38_Pick: Story = { render: () => <ChatPick /> };
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
