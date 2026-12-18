import type { Meta, StoryObj } from '@storybook/react-vite';
import { ListItem, Section } from './section.js';
import { Tag } from './tag.js';

const meta = {
  title: 'ui-tg/Tag',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-1.5 p-5">
      <Tag>Sinov darsi</Tag>
      <Tag tone="danger">650 000 soʻm qarz</Tag>
      <Tag tone="light">Kechikdi</Tag>
      <Tag tone="link">Yangi</Tag>
      <Tag tone="success">Toʻlandi</Tag>
    </div>
  ),
};

/** Belgi faqat eʼtibor kerak boʻlsa: hammasi joyida qatorda belgi yoʻq. */
export const InList: Story = {
  tags: ['primary'],
  render: () => (
    <div className="p-5 [--lg-inset:0px]">
      <Section title="Oʻquvchilar" footer="12 oʻquvchidan 2 tasida eʼtibor kerak">
        <ListItem
          title="Abdullayeva Madina"
          subtitle="IELTS 6.0"
          chevron
          onClick={() => undefined}
        />
        <ListItem
          title="Karimov Anvar"
          subtitle="IELTS 6.0"
          meta={<Tag tone="danger">650 000 soʻm qarz, 12 kun oʻtdi</Tag>}
          chevron
          onClick={() => undefined}
        />
        <ListItem
          title="Toʻxtayeva Sevinch"
          subtitle="CEFR B1"
          meta={<Tag>Ota-onasi ulanmagan</Tag>}
          chevron
          onClick={() => undefined}
        />
        <ListItem title="Dekabr toʻlovi" subtitle="5-dekabr, naqd" after="650 000" />
      </Section>
    </div>
  ),
};
