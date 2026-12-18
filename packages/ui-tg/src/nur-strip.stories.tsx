import type { Meta, StoryObj } from '@storybook/react-vite';
import { NurLegend, type NurMark, NurStrip } from './nur-strip.js';

const meta = {
  title: 'ui-tg/NurStrip',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const MONTH: NurMark[] = ['on', 'on', 'half', 'on', 'off', 'on', 'on', 'on', 'off', 'none', 'none'];
const TEST: NurMark[] = ['on', 'on', 'off', 'on', 'on', 'none', 'on', 'off', 'on', 'on'];

/** Oq sahifada: davomat (oddiy) va test javoblari (kichik) — yonida doim soʻz bilan xulosa. */
export const OnPaper: Story = {
  tags: ['primary'],
  render: () => (
    <div className="flex flex-col gap-6 p-5">
      <div className="flex flex-col gap-2">
        <NurStrip marks={MONTH} label="9 darsdan 7 tasiga keldi" />
        <p className="text-sm text-text-muted">9 darsdan 7 tasiga keldi, 1 marta kechikdi</p>
        <NurLegend
          items={[
            { mark: 'on', label: 'keldi' },
            { mark: 'half', label: 'kechikdi' },
            { mark: 'off', label: 'kelmadi' },
            { mark: 'none', label: 'dars hali boʻlmagan' },
          ]}
        />
      </div>
      <div className="flex flex-col gap-2">
        <NurStrip size="sm" marks={TEST} label="10 savoldan 7 tasi toʻgʻri" />
        <p className="text-sm text-text-muted">10 savoldan 7 tasi toʻgʻri, 1 tasi javobsiz</p>
      </div>
    </div>
  ),
};

/** Tun ustida (Hero ichida shu koʻrinishda). */
export const OnNight: Story = {
  render: () => (
    <div className="p-5">
      <div className="flex flex-col gap-3 rounded-[22px] bg-night p-5 text-night-text">
        <NurStrip on="night" marks={MONTH} label="9 darsdan 7 tasiga keldi" />
        <NurStrip on="night" size="sm" marks={TEST} label="10 savoldan 7 tasi toʻgʻri" />
      </div>
    </div>
  ),
};

/** Oy boshi: hali birorta dars boʻlmagan. */
export const NothingYet: Story = {
  render: () => (
    <div className="flex flex-col gap-2 p-5">
      <NurStrip marks={Array.from({ length: 12 }, () => 'none')} label="Dars hali boʻlmagan" />
      <p className="text-sm text-text-muted">Yanvarda 12 ta dars bor, birinchisi 4-yanvarda</p>
    </div>
  ),
};
