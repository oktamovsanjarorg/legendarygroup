import type { Meta, StoryObj } from '@storybook/react-vite';
import { stateStories } from '../story-kit.js';
import { AnnounceView } from './announce.js';

const noop = () => undefined;
const group = {
  groups: [{ id: 'g1', name: 'IELTS 7.0 — B2' }],
  groupId: 'g1',
  onGroup: () => undefined,
};
const meta: Meta = { title: 'miniapp/Ustoz/MT-10 Eʼlon yuborish' };
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  render: () => <AnnounceView {...group} recipients={20} onAttach={noop} onSend={noop} />,
};
/** Fayl tanlangan. */
export const Default: Story = {
  tags: ['primary'],
  render: () => (
    <AnnounceView
      {...group}
      recipients={20}
      fileName="jadval-noyabr.pdf"
      onAttach={noop}
      onSend={noop}
    />
  ),
};
/** Tunda: eʼlon ertalab 08:00 da boradi. */
export const Night: Story = {
  render: () => <AnnounceView {...group} recipients={20} night onAttach={noop} onSend={noop} />,
};
export const Sending: Story = {
  render: () => <AnnounceView {...group} recipients={20} sending onAttach={noop} onSend={noop} />,
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
