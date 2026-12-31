import { ROLE_PERMISSIONS } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { HelpView } from './help.js';

const meta: Meta = { title: 'miniapp/Xodim/MS-34 Yordam' };
export default meta;
type Story = StoryObj<typeof meta>;

export const MS34_Director: Story = {
  render: () => <HelpView permissions={ROLE_PERMISSIONS.director} onOpen={() => undefined} />,
};
export const MS34_Admin: Story = {
  render: () => <HelpView permissions={ROLE_PERMISSIONS.admin} onOpen={() => undefined} />,
};
