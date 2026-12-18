import type { Meta, StoryObj } from '@storybook/react-vite';
import { Hero } from './hero.js';
import { type NurMark, NurStrip } from './nur-strip.js';

const meta = {
  title: 'ui-tg/Hero',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const MONTH: NurMark[] = ['on', 'on', 'half', 'on', 'off', 'on', 'on', 'none', 'none', 'none'];
/** Oʻquvchi «Bugun»: eng muhim gap — dars vaqti; ostida oy davomati. */
export const Lesson: Story = {
  tags: ['primary'],
  render: () => (
    <div className="p-5">
      <Hero label="Bugungi dars" title="Dars 14:00 da" hint="IELTS 6.0 · 3-xona · Dilnoza Karimova">
        <NurStrip on="night" marks={MONTH} label="7 darsdan 6 tasiga keldi" />
        <p className="text-[15px] text-night-muted">
          Dekabrda <b className="font-semibold text-night-text">7 darsdan 6 tasiga</b> keldi
        </p>
      </Hero>
    </div>
  ),
};

/** Ota-ona: eʼtibor kerak — qizil hoshiya va bitta amal. */
export const Alert: Story = {
  render: () => (
    <div className="p-5">
      <Hero
        alert
        label="Bugun, 18-dekabr"
        title="Madina darsga kelmadi"
        hint="IELTS 6.0, soat 14:00. Sababini ustozga yozing."
        action={{ label: 'Ustozga yozish', onClick: () => undefined }}
      />
    </div>
  ),
};

/** Direktor: yirik son va juft sonlar. */
export const NumberWithStats: Story = {
  render: () => (
    <div className="p-5">
      <Hero
        size="xl"
        label="Dekabr tushumi, soʻm"
        title="48 750 000"
        hint="Noyabrga nisbatan 3 200 000 soʻm koʻp"
        stats={[
          { value: '118', label: 'toʻlagan oʻquvchi' },
          { value: '5', label: 'qarzdor' },
        ]}
      />
    </div>
  ),
};

/** Amal bajarilmoqda: tugma bosilmaydi. */
export const ActionDisabled: Story = {
  render: () => (
    <div className="p-5">
      <Hero
        title="IELTS 6.0 da davomat olinmagan"
        hint="Dars 16:00 da tugagan"
        action={{ label: 'Yuborilmoqda…', onClick: () => undefined, disabled: true }}
      />
    </div>
  ),
};
