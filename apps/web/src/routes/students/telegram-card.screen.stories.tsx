import type { Meta, StoryObj } from '@storybook/react-vite';
import { StudentTelegramView } from './telegram-card.js';

const view = (linked: boolean, canManage = true) => (
  <div className="max-w-md p-4">
    <StudentTelegramView
      linked={linked}
      canManage={canManage}
      busy={false}
      error={null}
      onUnlink={() => undefined}
    />
  </div>
);

const meta: Meta = { title: 'web/F1/W-06 Oʻquvchining Telegrami (T-126)' };
export default meta;
type Story = StoryObj<typeof meta>;

/** Ulangan — «Telegramdan uzish» (D6). */
export const Linked: Story = { tags: ['primary'], render: () => view(true) };
export const NotLinked: Story = { render: () => view(false) };
/** Ustoz: faqat holat. */
export const ReadOnly: Story = { render: () => view(true, false) };
