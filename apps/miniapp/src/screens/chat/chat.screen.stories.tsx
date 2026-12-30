import type { ChatInbox } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { stateStories } from '../story-kit.js';
import { draftOf, fullInbox, inbox, ME, richThread, thread, TODAY } from './chat-mock.js';
import { InboxView } from './inbox.js';
import { EMPTY_FILTER, type InboxFilter } from './inbox-model.js';
import { ChatWaiting } from './state.js';
import { ChatPick, ChatThreadView } from './thread.js';

const meta: Meta = { title: 'miniapp/Xabarlar (T-562)' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;
const NOBODY = new Set<string>();

function List({ data, start = EMPTY_FILTER }: { data: ChatInbox; start?: InboxFilter }) {
  const [filter, setFilter] = useState(start);
  const [query, setQuery] = useState('');
  return (
    <InboxView
      data={data}
      today={TODAY}
      filter={filter}
      onFilter={setFilter}
      search={{ query, onQuery: setQuery, found: NOBODY, loading: false }}
      announcements={{ last: null, onOpen: noop }}
      links={[
        { key: 'undelivered', onOpen: noop },
        { key: 'botBlocked', onOpen: noop },
      ]}
      onOpen={noop}
      sendMany={(b) => Promise.resolve({ sent: b.userIds.length, missed: 0 })}
    />
  );
}

function Thread({ rich = false, reachable = true }: { rich?: boolean; reachable?: boolean }) {
  const [text, setText] = useState('');
  const t = rich ? richThread : thread;
  return (
    <ChatThreadView
      thread={{ ...t, person: { ...t.person, reachable } }}
      me={ME}
      today={TODAY}
      draft={draftOf({ text, change: setText })}
      onHandled={noop}
      onCard={noop}
    />
  );
}

export const MS37_List: Story = { tags: ['primary'], render: () => <List data={inbox} /> };
export const MS37_Full: Story = { render: () => <List data={fullInbox} /> };
export const MS37_Undelivered: Story = {
  render: () => <List data={fullInbox} start={{ ...EMPTY_FILTER, folder: 'undelivered' }} />,
};
export const MS37_Empty: Story = {
  render: () => <List data={{ items: [], groups: [], tags: [] }} />,
};
export const MS38_Thread: Story = { tags: ['primary'], render: () => <Thread /> };
export const MS38_Rich: Story = { render: () => <Thread rich /> };
export const MS38_Unreachable: Story = { render: () => <Thread reachable={false} /> };
export const MS38_Pick: Story = { render: () => <ChatPick /> };
export const Loading: Story = {
  render: () => <ChatWaiting error={null} title="" onRetry={noop} />,
};
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
