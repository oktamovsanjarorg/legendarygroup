import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { QrCode } from 'lucide-react';
import type { ReactNode } from 'react';
import { OfflineFrame, STUDENT_TABS, stateStories, TabRoot } from '../story-kit.js';
import { GUARDIANS, PREFS, STUDENT } from './mock.js';
import { GuardianRows, NotificationPrefsSection } from './profile-parts.js';
import { StudentProfileView } from './profile.js';

const noop = () => undefined;
const Parents = ({ children }: { children?: ReactNode }) => (
  <Section title={t.guardianInvite.studentSection} footer={t.guardianInvite.studentHint}>
    {children}
    <ListItem
      before={<QrCode className="size-5 text-link" aria-hidden />}
      title={<span className="text-link">{t.studentPanel.linkGuardian}</span>}
      onClick={noop}
    />
  </Section>
);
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
  render: () => <StudentProfileView student={STUDENT} onSettings={noop} invite={<Parents />} />,
};
/** T-265: ulangan ota-onalar, «Ota-onamni ulash» va bildirishnoma sozlamalari. */
export const Guardians: Story = {
  render: () => (
    <StudentProfileView
      student={STUDENT}
      onSettings={noop}
      invite={
        <Parents>
          <GuardianRows guardians={GUARDIANS} />
        </Parents>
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
