import type { Meta, StoryObj } from '@storybook/react-vite';
import { OfflineFrame, STUDENT_TABS, stateStories, TabRoot } from '../story-kit.js';
import { GUARDIANS, STUDENT } from './mock.js';
import { StudentProfileView, type StudentProfileProps } from './profile.js';

const noop = () => undefined;
const props: StudentProfileProps = {
  student: STUDENT,
  guardians: GUARDIANS,
  teachers: { g1: 'Rustam Karimov' },
  onInvite: noop,
  onGroup: noop,
  onSettings: noop,
};
const meta: Meta = {
  title: 'miniapp/Oʻquvchi/M-STU-04 Profil',
  decorators: [
    (Story) => (
      <TabRoot active="/profile" tabs={STUDENT_TABS}>
        <Story />
      </TabRoot>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof meta>;

/** T-265: ulangan ota-onalar, guruhi va ustozi. */
export const Default: Story = {
  tags: ['primary'],
  render: () => <StudentProfileView {...props} />,
};
/** Guruhga hali yozilmagan, ota-onasi ulanmagan. */
export const Empty: Story = {
  render: () => (
    <StudentProfileView {...props} student={{ ...STUDENT, groups: [] }} guardians={[]} />
  ),
};
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      <StudentProfileView {...props} />
    </OfflineFrame>
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
