import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { MoneyAmount } from './money-amount.js';

const meta = { title: 'ui-tg/MoneyAmount' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Demo({ start }: { start: bigint | null }) {
  const [value, setValue] = useState(start);
  return (
    <div className="bg-surface p-4">
      <MoneyAmount
        label="Summa"
        value={value}
        onChange={setValue}
        hint="Boshqa summa boʻlsa, ustiga bosing"
      />
    </div>
  );
}

export const Default: Story = { render: () => <Demo start={800_000n} /> };
export const Empty: Story = { render: () => <Demo start={null} /> };
/** Eng uzun summa ham 320 px ekranga sigʻadi. */
export const Longest: Story = { render: () => <Demo start={999_999_999_999n} /> };
