import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { MarkDot, MarkGrid, type MarkKind } from './mark-dot.js';

const KINDS: readonly MarkKind[] = ['present', 'absent', 'late', 'excused', 'none'];
const DAYS = [1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 26].map((day, i) => ({
  id: String(day),
  day,
  date: `${day}-dekabr`,
  kind: KINDS[i === 11 ? 4 : i === 8 ? 2 : i === 6 ? 3 : i === 0 ? 1 : 0] ?? 'none',
}));

const meta = { title: 'ui-tg/MarkDot (davomat belgisi)' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Signs: Story = {
  tags: ['primary'],
  render: () => (
    <div className="flex flex-col gap-3 p-4">
      {(['md', 'sm'] as const).map((size) => (
        <div key={size} className="flex gap-3">
          {KINDS.map((k) => (
            <MarkDot key={k} kind={k} size={size} />
          ))}
        </div>
      ))}
    </div>
  ),
};

function Grid() {
  const [picked, setPicked] = useState<string | null>('19');
  return (
    <div className="m-3.5 rounded-2xl bg-bg p-3.5">
      <MarkGrid days={DAYS} picked={picked} onPick={setPicked} />
    </div>
  );
}
export const Month: Story = { render: () => <Grid /> };
