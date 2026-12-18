import type { Meta, StoryObj } from '@storybook/react-vite';
import { stateStories } from '../story-kit.js';
import { OralFormView, OralListView } from './oral.js';

const noop = () => undefined;
const group = 'IELTS 7.0 — B2-guruh';
const id = (n: number) => `01900000-0000-7000-8000-0000000000f${n}`;
const meta: Meta = { title: 'miniapp/Ustoz/MT-15 Savol-javob' };
export default meta;
type Story = StoryObj<typeof meta>;

const items = [
  {
    id: id(1),
    groupId: id(9),
    topic: 'Present Perfect — savollar',
    date: '2026-12-17',
    passed: 7,
    failed: 2,
    students: 10,
  },
  {
    id: id(2),
    groupId: id(9),
    topic: 'Irregular verbs',
    date: '2026-12-15',
    passed: 3,
    failed: 6,
    students: 10,
  },
];
const roster = [
  { studentId: id(3), fullName: 'Aziza Karimova', passed: true, note: '' },
  { studentId: id(4), fullName: 'Bekzod Oʻrinov', passed: false, note: 'Takrorlasin' },
  { studentId: id(5), fullName: 'Dilshod Rahimov', passed: null, note: '' },
];

export const List: Story = {
  tags: ['primary'],
  render: () => (
    <OralListView groupName={group} items={items} canCreate onCreate={noop} onOpen={noop} />
  ),
};
export const Empty: Story = {
  render: () => (
    <OralListView groupName={group} items={[]} canCreate onCreate={noop} onOpen={noop} />
  ),
};
/** MT-16 kiritish: ✅/❌ bir bosishda, qatnashmagan — belgisiz. */
export const Form: Story = {
  render: () => (
    <OralFormView
      groupName={group}
      today="2026-12-17"
      initial={{ topic: 'Present Perfect — savollar', date: '2026-12-17' }}
      roster={roster}
      editable
      onSave={noop}
      onDelete={noop}
    />
  ),
};
/** Muddat (3 kun) tugagan — faqat ko'rish. */
export const ReadOnly: Story = {
  render: () => (
    <OralFormView
      groupName={group}
      today="2026-12-17"
      initial={{ topic: 'Irregular verbs', date: '2026-12-10' }}
      roster={roster}
      editable={false}
      onSave={noop}
    />
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
