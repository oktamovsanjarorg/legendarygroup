import type { Meta, StoryObj } from '@storybook/react-vite';
import { type OnboardPhase, OnboardingView } from './onboarding.js';

const meta: Meta = { title: 'miniapp/Umumiy/C-03 Xush kelibsiz (Q-111, T-229)' };
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;
const view = (
  phase: OnboardPhase,
  over: { canShare?: boolean; error?: string; fullName?: string; nameKnown?: boolean } = {},
) => (
  <OnboardingView
    phase={phase}
    canShare={over.canShare ?? true}
    busy={false}
    error={over.error ?? null}
    fullName={over.fullName ?? ''}
    nameKnown={over.nameKnown ?? false}
    phone=""
    onFullName={noop}
    onPhone={noop}
    onShare={noop}
    onTyped={noop}
    onSendTyped={noop}
    onBack={noop}
    onRefresh={noop}
    onBot={noop}
  />
);

export const C03_Name: Story = { tags: ['primary'], render: () => view('name') };
export const C03_NameFilled: Story = {
  render: () => view('name', { fullName: 'Dilnura Allayarova' }),
};
export const C03_Requested: Story = { render: () => view('requested') };
export const C03_Typed: Story = {
  render: () => view('typed', { fullName: 'Dilnura Allayarova', nameKnown: true }),
};
export const C03_Conflict: Story = {
  render: () =>
    view('name', {
      fullName: 'Dilnura Allayarova',
      error: 'Bu raqam boshqa Telegram akkauntga ulangan.',
    }),
};
export const C03_OldClient: Story = { render: () => view('name', { canShare: false }) };
