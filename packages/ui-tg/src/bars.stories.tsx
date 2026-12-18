import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bars, Meter } from './bars.js';

const meta = {
  title: 'ui-tg/Bars',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Tushum oylar boʻyicha: joriy oy `night`, qolganlari sokin. */
export const Revenue: Story = {
  tags: ['primary'],
  render: () => (
    <div className="flex flex-col gap-2 p-5">
      <h2 className="font-serif text-[19px] font-semibold">Tushum, mln soʻm</h2>
      <Bars
        label="Dekabr tushumi 48,7 mln soʻm, olti oy ichida eng yuqori"
        items={[
          { label: 'Iyul', value: 31_200_000n, caption: '31,2' },
          { label: 'Avg', value: 28_900_000n, caption: '28,9' },
          { label: 'Sen', value: 41_000_000n, caption: '41,0' },
          { label: 'Okt', value: 44_300_000n, caption: '44,3' },
          { label: 'Noy', value: 45_500_000n, caption: '45,5' },
          { label: 'Dek', value: 48_750_000n, caption: '48,7', tone: 'night' },
        ]}
      />
    </div>
  ),
};

/** Davomat haftalar boʻyicha: urgʻu `light`. */
export const Attendance: Story = {
  render: () => (
    <div className="p-5">
      <Bars
        label="Shu hafta 100 oʻquvchidan 91 tasi keldi"
        items={[
          { label: '1-hafta', value: 84 },
          { label: '2-hafta', value: 88 },
          { label: '3-hafta', value: 79 },
          { label: 'Shu hafta', value: 91, tone: 'light' },
        ]}
      />
    </div>
  ),
};

/** Boʻsh holat: hali maʼlumot yoʻq — nima qachon chiqishi yoziladi. */
export const Empty: Story = {
  render: () => (
    <div className="flex flex-col gap-2 p-5">
      <Bars
        label="Yanvarda hali toʻlov yoʻq"
        items={['Yan', 'Fev', 'Mar'].map((label) => ({ label, value: 0n }))}
      />
      <p className="text-sm text-text-muted">
        Birinchi toʻlov qabul qilingach shu yerda koʻrinadi.
      </p>
    </div>
  ),
};

/** Chiziqli oʻlchagich: oddiy, urgʻu va xavf. Yonida doim sanoq. */
export const Meters: Story = {
  render: () => (
    <div className="flex flex-col gap-5 p-5">
      {(
        [
          ['night', 9, 12, 'IELTS 6.0: 12 oʻrindan 9 tasi band'],
          ['light', 18, 20, 'Savollarning 20 tadan 18 tasi toʻgʻri'],
          ['danger', 3, 12, 'CEFR B1: 12 oʻquvchidan 3 tasi toʻlagan'],
          ['night', 0, 12, 'Yangi guruh: hali oʻquvchi yoʻq'],
        ] as const
      ).map(([tone, value, max, label]) => (
        <div key={label} className="flex flex-col gap-2">
          <p className="text-[15px] text-text">{label}</p>
          <Meter tone={tone} value={value} max={max} label={label} />
        </div>
      ))}
    </div>
  ),
};
