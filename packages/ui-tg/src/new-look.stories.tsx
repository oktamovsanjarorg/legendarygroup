import type { Meta, StoryObj } from '@storybook/react-vite';
import { CircleAlert, Clock, MessageCircle, UserCheck, UserPlus, Wallet } from 'lucide-react';
import { QuickActions } from './action-tile.js';
import { Avatar } from './avatar.js';
import { BarRow, barTone } from './bar-row.js';
import { CountTile } from './count-tile.js';
import { HeroCard } from './hero-card.js';
import { ToneIcon, ToneMark } from './icon-tone.js';
import { LessonRow, NowTag, RowButton } from './lesson-row.js';
import { NowCard } from './now-card.js';
import { RingRow } from './ring.js';
import { ListItem, Section } from './section.js';

/** Yangi koʻrinish qismlari (T-550): bosh karta, dars qatori, halqa, chiziqli qator, avatar. */
const meta = { title: 'ui-tg/NewLook' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const go = () => undefined;

export const Hero: Story = {
  render: () => (
    <div className="flex flex-col gap-2.5 p-3.5">
      <HeroCard
        cells={[
          { key: 'a', value: '800 000', label: 'soʻm bugun tushdi', note: 'kecha 0 soʻm' },
          { key: 'b', value: '0/3', label: 'davomat olindi', note: '1 dars kutyapti', onClick: go },
        ]}
      />
      <HeroCard cells={[{ key: 'a', value: '128 450 000', label: 'soʻm shu oy tushdi' }]} />
    </div>
  ),
};

export const Actions: Story = {
  render: () => (
    <div className="p-3.5">
      <QuickActions
        oneRow
        items={[
          { key: 'p', label: 'Toʻlovlar', icon: Wallet, tone: 'green', onClick: go },
          { key: 'a', label: 'Davomat', icon: UserCheck, tone: 'blue', badge: 2, onClick: go },
          { key: 'd', label: 'Qarzdorlar', icon: CircleAlert, tone: 'red', onClick: go },
          { key: 'n', label: 'Yangi oʻquvchi', icon: UserPlus, tone: 'violet', onClick: go },
        ]}
      />
    </div>
  ),
};

export const Lessons: Story = {
  render: () => (
    <div className="p-3.5">
      <Section title="Bugungi darslar" action={{ label: 'Jadval', onClick: go }}>
        <LessonRow
          start="09:00"
          end="10:30"
          title="9-A matematika"
          subtitle="Karimova Nodira · 1-xona"
          tone="attention"
          onClick={go}
          after={<RowButton onClick={go}>Belgilash</RowButton>}
        />
        <LessonRow
          start="11:00"
          end="12:30"
          title="Chuqurlashtirilgan ingliz tili, kechki guruh"
          subtitle="Abdurahmonov Muhammadamin · 2-xona"
          tone="now"
          onClick={go}
          after={<NowTag>Hozir</NowTag>}
        />
        <LessonRow start="16:00" title="Kimyo 11-sinf" tone="idle" after="Keyinroq" />
        <LessonRow start="18:00" title="Fizika" tone="done" after="8/10 keldi" onClick={go} />
      </Section>
    </div>
  ),
};

export const Rows: Story = {
  render: () => (
    <div className="flex flex-col gap-4 p-3.5">
      <Section title="Eʼtibor kerak">
        <ListItem
          before={<ToneIcon icon={MessageCircle} tone="blue" />}
          title="Xabarlar"
          subtitle="Javob kutyapti"
          count={3}
          onClick={go}
        />
        <ListItem
          before={<ToneIcon icon={Clock} tone="amber" />}
          title="Belgilanmagan davomat"
          subtitle="Kimyo 11-sinf, 24-dekabr"
          count={1}
          onClick={go}
        />
      </Section>
      <Section title="Oʻquvchilar">
        {['Tursunova Malika', 'Aliyev Jasur', 'Gʻaniyeva Shahzoda'].map((n) => (
          <ListItem key={n} before={<Avatar name={n} />} title={n} subtitle="9-A matematika" />
        ))}
      </Section>
    </div>
  ),
};

export const Rings: Story = {
  render: () => (
    <div className="flex flex-col gap-3 p-3.5">
      <RingRow
        items={[
          { label: 'Davomat', text: '89,5%', percent: 89.5, tone: 'warning', onClick: go },
          { label: 'Test oʻrtachasi', text: '100%', percent: 100, tone: 'success', onClick: go },
          { label: 'Eʼtibor kerak', text: '12', tone: 'danger', onClick: go },
        ]}
      />
      <RingRow
        items={[
          { label: 'Davomat', text: '—', percent: null },
          { label: 'Eʼtibor kerak', text: '0' },
        ]}
      />
    </div>
  ),
};

export const Bars: Story = {
  render: () => (
    <div className="p-3.5">
      <Section title="Tushum: shu oy">
        {[
          {
            title: '9-A matematika',
            value: '6 400 000 soʻm',
            percent: 100,
            note: '+800 000 soʻm bugun',
          },
          { title: '10-B matematika', value: '6 000 000 soʻm', percent: 94 },
          { title: 'Ingliz tili B1', value: '0 soʻm', percent: 0 },
        ].map((r, i) => (
          <BarRow key={r.title} {...r} tone={barTone(i)} />
        ))}
      </Section>
    </div>
  ),
};

export const Counts: Story = {
  render: () => (
    <div className="grid grid-cols-3 gap-2 p-3.5">
      <CountTile icon={UserPlus} tone="violet" count={2} label="Yangi oʻquvchilar" onClick={go} />
      <CountTile
        icon={CircleAlert}
        tone="rose"
        count={128}
        label="Yangi qiziqqanlar"
        onClick={go}
      />
      <CountTile
        icon={MessageCircle}
        tone="teal"
        count={1}
        label="Bogʻlanish soʻrovi"
        onClick={go}
      />
    </div>
  ),
};

/** Hozir ketayotgan ish: oq tugma bilan yoki butun karta bosiladigan (T-555, T-557). */
export const Now: Story = {
  render: () => (
    <div className="flex flex-col gap-2.5 p-3.5">
      <NowCard
        label="Dars ketyapti"
        when="11:00–12:30"
        title="Ingliz tili B1"
        subtitle="2-xona · 8 oʻquvchi"
        action="Davomatni belgilash"
        onClick={go}
      />
      <NowCard
        label="Hozir ishlanyapti"
        when="ertaga 20:00 gacha"
        title="5-mavzu: kasrlar"
        subtitle="9-A · 11 tadan 3 tasi topshirdi"
        percent={27}
        onClick={go}
      />
      <Section>
        <ListItem before={<ToneMark text="9A" tone="blue" />} title="9-A matematika" chevron />
        <ListItem before={<ToneMark text="B1" tone="teal" />} title="Ingliz tili B1" count="3/11" />
      </Section>
    </div>
  ),
};
