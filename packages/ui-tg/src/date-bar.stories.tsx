import type { Meta, StoryObj } from '@storybook/react-vite';
import { DateBar } from './date-bar.js';
import { MonthPicker, type PickDay } from './month-picker.js';

const meta = { title: 'ui-tg/DateBar va MonthPicker' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const go = () => undefined;
const labels = { prevLabel: 'Oldingi dars', nextLabel: 'Keyingi dars' };
const DAYS = new Map<string, PickDay>(
  [1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 26, 29].map((d) => [
    `2026-12-${String(d).padStart(2, '0')}`,
    { tone: d === 22 ? 'alert' : 'default', label: `${d}-dekabr`, count: d === 24 ? 2 : 1 },
  ]),
);

export const Bar: Story = {
  render: () => (
    <div className="flex flex-col gap-3 p-3.5">
      <DateBar
        {...labels}
        title="Seshanba, 29-dekabr"
        note="oxirgi dars"
        onPrev={go}
        onOpen={go}
        openLabel="kalendar"
      />
      <DateBar
        {...labels}
        title="Chorshanba, 30-sentabr"
        note="3 kun oldin · 14:00"
        onPrev={go}
        onNext={go}
        onOpen={go}
      />
    </div>
  ),
};
export const Month: Story = {
  render: () => (
    <div className="m-3.5 rounded-[22px] bg-bg p-3.5">
      <MonthPicker month="2026-12" days={DAYS} selected="2026-12-29" onSelect={go} />
    </div>
  ),
};
