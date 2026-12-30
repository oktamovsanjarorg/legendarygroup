import type { Meta, StoryObj } from '@storybook/react-vite';
import { LineChart } from './line-chart.js';

const meta: Meta<typeof LineChart> = {
  title: 'ui-tg/LineChart',
  component: LineChart,
  args: {
    caption: 'Oʻrtacha, 25 ta baho',
    total: '88',
    emptyLabel: 'Hali baho qoʻyilmagan',
    points: [],
  },
  decorators: [
    (Story) => (
      <div className="bg-surface p-3.5">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof meta>;

const of = (...values: number[]) =>
  values.map((value, i) => ({ label: i === 0 ? '3-dek' : String(3 + i * 2), value }));

export const Default: Story = { args: { points: of(95, 85, 80, 100, 90, 90, 90, 80) } };
export const LowScores: Story = { args: { points: of(67, 20, 0, 45), total: '33' } };
export const SinglePoint: Story = { args: { points: of(85), total: '85' } };
export const FiveScale: Story = { args: { points: of(4, 5, 3.5), max: 5, total: '4' } };
export const Empty: Story = {};
