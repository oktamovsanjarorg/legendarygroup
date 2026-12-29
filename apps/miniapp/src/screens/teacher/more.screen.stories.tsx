import type { Meta, StoryObj } from '@storybook/react-vite';
import { OfflineFrame, stateStories, TabRoot } from '../story-kit.js';
import { MONTHS } from './mock-more.js';
import { TeacherMoreView, type TeacherMoreKey } from './more.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-11 Yana' };
export default meta;
type Story = StoryObj<typeof meta>;

const ALL: TeacherMoreKey[] = ['chat', 'announce', 'schedule', 'results', 'payroll', 'settings'];
const view = (payroll: (typeof MONTHS)[number] | null | undefined, chat = 3) => (
  <TeacherMoreView
    who="Karimova Nodira · Ustoz"
    items={ALL}
    chat={chat}
    payroll={payroll}
    onOpen={noop}
  />
);

export const Default: Story = {
  tags: ['primary'],
  render: () => <TabRoot active="/profile">{view(MONTHS[0])}</TabRoot>,
};
export const Empty: Story = {
  render: () => <TabRoot active="/profile">{view(null, 0)}</TabRoot>,
};
export const Offline: Story = { render: () => <OfflineFrame>{view(undefined, 0)}</OfflineFrame> };
// CSF indekseri destrukturlashni tanimaydi — har holat alohida eksport.
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
