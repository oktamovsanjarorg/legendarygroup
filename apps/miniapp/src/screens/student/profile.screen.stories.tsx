import { miniappMessages as t } from '@lg/i18n';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { InviteGuardian } from '../common/invite-guardian.js';
import { OfflineFrame, STUDENT_TABS, stateStories, TabRoot } from '../story-kit.js';
import { GUARDIANS, PREFS, STUDENT } from './mock.js';
import { GuardianRows, NotificationPrefsSection } from './profile-parts.js';
import { StudentProfileView } from './profile.js';

const noop = () => undefined;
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

export const Default: Story = {
  tags: ['primary'],
  render: () => <StudentProfileView student={STUDENT} onSettings={noop} />,
};
/** T-222: ota-onani taklif qilish — havola yaratilgan (nusxa olish uchun koʻrinadi). */
export const InviteSent: Story = {
  render: () => (
    <StudentProfileView
      student={STUDENT}
      onSettings={noop}
      invite={
        <InviteGuardian
          title={t.guardianInvite.studentSection}
          hint={t.guardianInvite.studentHint}
          busy={false}
          url="https://t.me/legendary_bot?start=gi_Q2xhdWRlUmVhZHlJbnZpdGVUb2tlbjAx"
          onInvite={noop}
        />
      }
    />
  ),
};
/** T-265: ulangan ota-onalar, «Ota-onamni ulash» va bildirishnoma sozlamalari. */
export const Guardians: Story = {
  render: () => (
    <StudentProfileView
      student={STUDENT}
      onSettings={noop}
      invite={
        <InviteGuardian
          title={t.guardianInvite.studentSection}
          hint={t.guardianInvite.studentHint}
          action={t.studentPanel.linkGuardian}
          busy={false}
          url={null}
          onInvite={noop}
        >
          <GuardianRows guardians={GUARDIANS} />
        </InviteGuardian>
      }
      notifications={<NotificationPrefsSection prefs={PREFS} onToggle={noop} />}
    />
  ),
};
/** Guruhga hali yozilmagan. */
export const Empty: Story = {
  render: () => <StudentProfileView student={{ ...STUDENT, groups: [] }} onSettings={noop} />,
};
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      <StudentProfileView student={STUDENT} onSettings={noop} />
    </OfflineFrame>
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
