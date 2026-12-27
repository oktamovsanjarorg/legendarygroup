import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { CheckItem } from './check-item.js';
import { Section } from './section.js';
import { StatusChip } from './status-chip.js';

const meta = { title: 'ui-tg/CheckItem' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Demo() {
  const [on, setOn] = useState<string[]>(['a']);
  const toggle = (id: string) =>
    setOn((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  return (
    <div className="p-4">
      <Section title="Guruhlar">
        <CheckItem
          checked={on.includes('a')}
          title="9-A matematika"
          subtitle="16 oʻquvchi"
          onToggle={() => toggle('a')}
        />
        <CheckItem
          checked={on.includes('b')}
          title="10-B matematika"
          subtitle="15 oʻquvchi"
          after={<StatusChip tone="muted">Yordamchi</StatusChip>}
          onToggle={() => toggle('b')}
        />
        <CheckItem checked disabled title="Aliyeva Madina" onToggle={() => undefined} />
      </Section>
    </div>
  );
}

export const Interactive: Story = { render: () => <Demo /> };
