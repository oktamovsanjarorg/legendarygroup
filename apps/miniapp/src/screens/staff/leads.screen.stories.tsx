import type { GroupListItem } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { leadForm } from '../../data/staff-leads.js';
import { stateStories } from '../story-kit.js';
import { LeadFormView } from './lead-forms.js';
import { LostSheet, TrialSheet } from './lead-sheets.js';
import { LeadsView, LeadView } from './leads.js';
import { lead, lesson } from './lists-mock.js';

const meta: Meta = { title: 'miniapp/Xodim/MS-09 Qiziqqanlar' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;

const list = (items: (typeof lead)[]) => (
  <LeadsView
    items={items}
    status="new"
    counts={{ new: items.length, contacted: 4, trial: 2, won: 18, lost: 6 }}
    query=""
    summary="Shu oy 12 kishi"
    today="2026-11-24"
    onStatus={noop}
    onQuery={noop}
    onOpen={noop}
    onAdd={noop}
  />
);
export const List: Story = { tags: ['primary'], render: () => list([lead]) };
export const Empty: Story = { render: () => list([]) };
export const Card: Story = {
  render: () => (
    <LeadView
      lead={lead}
      today="2026-11-24"
      busy={false}
      onStatus={noop}
      onLost={noop}
      onTrial={noop}
      onConvert={noop}
      onEdit={noop}
      onStudent={noop}
    />
  ),
};
export const Form: Story = {
  render: () => (
    <LeadFormView
      title="Yangi lid"
      form={leadForm(lead)}
      courses={[{ id: 'c1', name: 'Ingliz tili' }]}
      saving={false}
      onForm={noop}
      onSave={noop}
    />
  ),
};
export const Lost: Story = {
  render: () => <LostSheet name="Aliyev Vali" saving={false} onClose={noop} onSave={noop} />,
};
export const Trial: Story = {
  render: () => (
    <TrialSheet
      name="Aliyev Vali"
      groups={[{ id: 'g1', name: 'IELTS A1', slots: [] } as unknown as GroupListItem]}
      groupId="g1"
      lessons={[lesson]}
      saving={false}
      onClose={noop}
      onGroup={noop}
      onSave={noop}
    />
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
