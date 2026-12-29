import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { PillChoice, TileChoice } from './choice.js';
import { RowField, RowValue } from './row-field.js';
import { Section } from './section.js';

/** Karta ichidagi maydonlar va tanlovlar (T-554): «Yangi oʻquvchi» formasi. */
const meta = { title: 'ui-tg/FormRows' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Maydonlar: Story = {
  render: () => (
    <div className="p-3.5">
      <Section>
        <RowField label="Ism va familiya" defaultValue="Aliyev Vali" />
        <RowField label="Telefon" placeholder="+998 90 123 45 67" hint="Telegramdagi raqami" />
        <RowField label="Titul kodi" defaultValue="0" error="1 dan 999 gacha son" />
        <li>
          <RowValue label="Kelgan sanasi" value="29-dekabr" hint="Bugun" />
        </li>
      </Section>
    </div>
  ),
};

const GROUPS = ['9-A matematika', 'Ingliz tili B1', 'Matematika — oliy oʻquv yurtiga tayyorlov'];

function Choices() {
  const [group, setGroup] = useState<string | null>(GROUPS[0] ?? null);
  const [pay, setPay] = useState('full');
  return (
    <div className="flex flex-col gap-5 bg-surface p-3.5">
      <PillChoice
        label="Guruh"
        value={group}
        options={GROUPS.map((value) => ({ value, label: value }))}
        onChange={setGroup}
      />
      <TileChoice
        label="Shu oy uchun"
        value={pay}
        options={[
          { value: 'full', title: '400 000', hint: 'Toʻliq oy' },
          { value: 'rest', title: '66 000', hint: 'Qolgan 2 dars' },
        ]}
        onChange={setPay}
      />
    </div>
  );
}
export const Tanlovlar: Story = { render: () => <Choices /> };
