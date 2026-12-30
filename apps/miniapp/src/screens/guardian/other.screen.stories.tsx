import type { Meta, StoryObj } from '@storybook/react-vite';
import { stateStories } from '../story-kit.js';
import { AbsenceView } from './absence.js';
import { ABSENCE_DAYS, ABSENCE_TODAY, CHILD_TABS } from './mock.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ota-ona/MG-08 Darsga kelolmaydi' };
export default meta;
type Story = StoryObj<typeof meta>;

const ABSENCE = { today: ABSENCE_TODAY, days: ABSENCE_DAYS, onSend: noop };
export const MG08_Absence: Story = {
  tags: ['primary'],
  render: () => <AbsenceView {...ABSENCE} childTabs={CHILD_TABS} selected="c1" onSelect={noop} />,
};
/** M-STU-09: oʻquvchining oʻzi. */
export const MSTU09_Absence: Story = {
  tags: ['primary'],
  render: () => <AbsenceView {...ABSENCE} self />,
};
export const MG08_NoLessons: Story = {
  render: () => <AbsenceView {...ABSENCE} days={[]} self />,
};
export const MG08_Sent: Story = {
  render: () => (
    <AbsenceView {...ABSENCE} sent={{ date: '2026-11-13', reason: 'Kasal' }} onAgain={noop} />
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
