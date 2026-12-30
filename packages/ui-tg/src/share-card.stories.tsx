import type { Meta, StoryObj } from '@storybook/react-vite';
import { ShareCard } from './share-card.js';

const meta: Meta = { title: 'ui-tg/ShareCard' };
export default meta;

export const Payments: StoryObj = {
  tags: ['primary'],
  render: () => (
    <ShareCard
      items={[
        { key: 'cash', label: 'Naqd', value: '9 900 000', percent: 50, tone: 'green' },
        { key: 'bank', label: 'Bank', value: '5 200 000', percent: 26, tone: 'teal' },
        { key: 'card', label: 'Karta', value: '4 700 000', percent: 24, tone: 'blue' },
      ]}
    />
  ),
};
