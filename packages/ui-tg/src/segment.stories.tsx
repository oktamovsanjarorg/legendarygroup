import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Chips, Segment } from './segment.js';
import { Sheet } from './sheet.js';
import { PrimaryButton } from './states.js';

const meta = {
  title: 'ui-tg/Segment',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const SECTIONS = [
  { value: 'students', label: 'Oʻquvchilar' },
  { value: 'attendance', label: 'Davomat' },
  { value: 'grades', label: 'Baholar' },
  { value: 'tests', label: 'Testlar' },
] as const;

const FILTERS = [
  { value: 'all', label: 'Hammasi · 123' },
  { value: 'debt', label: 'Qarzdor · 5' },
  { value: 'noParent', label: 'Ota-onasiz · 96' },
  { value: 'archive', label: 'Arxiv' },
] as const;

function Demo() {
  const [section, setSection] = useState<(typeof SECTIONS)[number]['value']>('attendance');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('all');
  return (
    <div className="flex flex-col gap-4 p-5">
      <Segment label="Guruh boʻlimi" value={section} options={SECTIONS} onChange={setSection} />
      <Chips label="Oʻquvchilar filtri" value={filter} options={FILTERS} onChange={setFilter} />
    </div>
  );
}

/** Tagiga chizilgan tablar va filtr: bosilsa almashadi; filtr telefonda suriladi. */
export const SegmentAndChips: Story = {
  tags: ['primary'],
  render: () => <Demo />,
};

function SheetDemo({ initial }: { initial: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="p-5">
      <PrimaryButton onClick={() => setOpen(true)}>Farzandim kela olmaydi</PrimaryButton>
      <Sheet
        open={open}
        title="Madina bugun kela olmaydi"
        closeLabel="Yopish"
        onClose={() => setOpen(false)}
      >
        <p className="text-[15px] text-text-muted">
          Ustoz Dilnoza Karimova xabar oladi. Dars: IELTS 6.0, bugun 14:00.
        </p>
        <PrimaryButton onClick={() => setOpen(false)}>Ustozga xabar berish</PrimaryButton>
      </Sheet>
    </div>
  );
}

/** Pastki oyna: fon bosilsa yoki Escape — yopiladi. */
export const SheetOpen: Story = {
  render: () => <SheetDemo initial />,
};

export const SheetClosed: Story = {
  render: () => <SheetDemo initial={false} />,
};
