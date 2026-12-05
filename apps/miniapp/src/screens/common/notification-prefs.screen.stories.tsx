import type { Meta, StoryObj } from '@storybook/react-vite';
import { NotificationPrefsView } from './notification-prefs.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Umumiy/C-04 Bildirishnomalar' };
export default meta;
type Story = StoryObj<typeof meta>;

const items = [
  { type: 'attendance_absent', enabled: true, isMandatory: true, titleUz: '' },
  { type: 'billing_reminder', enabled: true, isMandatory: true, titleUz: '' },
  { type: 'grade_recorded', enabled: true, isMandatory: false, titleUz: '' },
  { type: 'weekly_parent_report', enabled: false, isMandatory: false, titleUz: '' },
  { type: 'announcement', enabled: true, isMandatory: false, titleUz: '' },
] as const;

/** FR-RPT-4: majburiy turlar — oʻchirib boʻlmaydi. */
export const Default: Story = {
  tags: ['primary'],
  render: () => <NotificationPrefsView items={items} onToggle={noop} />,
};
export const Saving: Story = {
  render: () => <NotificationPrefsView items={items} busy="announcement" onToggle={noop} />,
};
