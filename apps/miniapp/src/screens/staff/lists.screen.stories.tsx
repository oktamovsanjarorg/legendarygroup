import type { Meta, StoryObj } from '@storybook/react-vite';
import { emptyAnn } from '../../data/staff-announcements.js';
import { stateStories } from '../story-kit.js';
import { AnnFormView, AnnouncementsView, AnnouncementView } from './announcements.js';
import { AuditLogList, AuditScreen, StaffActivityList, SuspiciousList } from './audit.js';
import { AuditRecord } from './audit-sheet.js';
import {
  activity,
  announcement,
  annStats,
  auditItem,
  suspicious,
  undeliveredItem,
} from './lists-mock.js';
import { BotBlockedView } from './bot-blocked.js';
import { UndeliveredView } from './undelivered.js';

const meta: Meta = { title: 'miniapp/Xodim/Aloqa va audit (MS-15, 26, 33)' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;

export const MS15_List: Story = {
  tags: ['primary'],
  render: () => <AnnouncementsView items={[announcement]} onOpen={noop} onAdd={noop} />,
};
export const MS15_Empty: Story = {
  render: () => <AnnouncementsView items={[]} onOpen={noop} onAdd={noop} />,
};
const annForm = (over: object = {}, night = false) => (
  <AnnFormView
    night={night}
    form={{
      ...emptyAnn,
      title: 'Umumiy yigʻilish',
      body: 'Shanba kuni soat 10:00 da yigʻilish boʻladi.',
      ...over,
    }}
    groups={[
      { id: 'g1', name: 'IELTS A1' },
      { id: 'g2', name: 'Kimyo 9-sinf' },
    ]}
    courses={[]}
    places={['Chelak', 'Shahar']}
    subjects={['Kimyo', 'Ingliz tili']}
    saturday="2026-12-26T09:00"
    count={148}
    blocked={7}
    file={{ kind: 'empty' }}
    sending={false}
    onForm={noop}
    onPickFile={noop}
    onSend={noop}
  />
);
export const MS15_New: Story = { render: () => annForm({ scheduleAt: '2026-12-26T09:00' }) };
export const MS15_NewNight: Story = { render: () => annForm({}, true) };
export const MS15_NewGroups: Story = {
  render: () => annForm({ targetType: 'group', groupIds: ['g1', 'g2'], recipients: 'guardians' }),
};
export const MS15_BotBlocked: Story = {
  tags: ['primary'],
  render: () => (
    <BotBlockedView
      onOpen={noop}
      items={[
        {
          userId: 'u1',
          kind: 'guardian',
          name: 'Aliyeva Nodira',
          phone: '+998901234567',
          studentNames: ['Aliyev Vali'],
          studentIds: ['s1'],
          groups: ['IELTS A1'],
          blockedAt: '2026-12-18T06:00:00.000Z',
        },
        {
          userId: 'u2',
          kind: 'student',
          name: 'Karimov Jasur',
          phone: '+998907654321',
          studentNames: [],
          studentIds: ['s2'],
          groups: ['Kimyo 9-sinf'],
          blockedAt: '2026-12-15T11:30:00.000Z',
        },
      ]}
    />
  ),
};
export const MS15_Stats: Story = { render: () => <AnnouncementView stats={annStats} /> };
const undelivered = (items: (typeof undeliveredItem)[]) => (
  <UndeliveredView items={items} filter="all" busy={false} onFilter={noop} onRetry={noop} />
);
export const MS26_List: Story = { render: () => undelivered([undeliveredItem]) };
export const MS26_Empty: Story = { render: () => undelivered([]) };
export const MS33_Log: Story = {
  render: () => (
    <AuditScreen tab="log" onTab={noop}>
      <AuditLogList
        items={[auditItem]}
        today="2026-11-24"
        filter="all"
        hasMore
        onFilter={noop}
        onMore={noop}
        onOpen={noop}
      />
    </AuditScreen>
  ),
};
export const MS33_Suspicious: Story = {
  render: () => (
    <AuditScreen tab="suspicious" onTab={noop}>
      <SuspiciousList items={[suspicious]} today="2026-11-24" onOpen={noop} />
    </AuditScreen>
  ),
};
export const MS33_Staff: Story = {
  render: () => (
    <AuditScreen tab="staff" onTab={noop}>
      <StaffActivityList items={[activity]} />
    </AuditScreen>
  ),
};
export const MS33_Item: Story = {
  render: () => <AuditRecord item={auditItem} today="2026-11-24" />,
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
