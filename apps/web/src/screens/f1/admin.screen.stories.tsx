import { webMessages as t } from '@lg/i18n';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { WebFrame, webStates } from '../story-kit.js';
import { SETTINGS, STAFF } from './mock.js';
import { SettingsView } from './settings.js';
import { StaffView } from './staff.js';

const noop = () => undefined;
const meta: Meta = { title: 'web/F1/W-28–29 Xodimlar va sozlamalar' };
export default meta;
type Story = StoryObj<typeof meta>;

export const W28_Staff: Story = {
  tags: ['primary'],
  render: () => (
    <WebFrame active="/staff">
      <StaffView rows={STAFF} onInvite={noop} onOpen={noop} />
    </WebFrame>
  ),
};
export const W29_Settings: Story = {
  tags: ['primary'],
  render: () => (
    <WebFrame active="/settings">
      <SettingsView section="billing" s={SETTINGS} onSection={noop} />
    </WebFrame>
  ),
};
const states = webStates('/staff', t.staff.title);
export const Loading: Story = states.Loading;
export const Error: Story = states.Error;
export const Forbidden: Story = states.Forbidden;
