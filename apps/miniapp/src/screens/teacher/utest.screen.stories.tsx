import type { Meta, StoryObj } from '@storybook/react-vite';
import { TESTS } from './mock-more.js';
import { TestsView } from './tests.js';
import { UtestLinkView } from './utest-link.js';
import { UtestPanel } from './utest-panel.js';

const noop = () => undefined;
const group = 'DTM — 1-guruh';
const link = 'https://t.me/Utestappbot?startapp=K7M2QX';
const meta: Meta = { title: 'miniapp/Ustoz/MT-07b utest bilan bogʻlash' };
export default meta;
type Story = StoryObj<typeof meta>;

const WITH_UTEST = [
  { ...TESTS[0]!, id: 'u1', name: 'DTM sinov — 1-blok', source: 'utest' as const },
  ...TESTS,
];

export const MT07_WithUtest: Story = {
  tags: ['primary'],
  render: () => (
    <TestsView
      groupName={group}
      tests={WITH_UTEST}
      canManage
      onCreate={noop}
      onOpen={noop}
      onLinkUtest={noop}
    />
  ),
};
export const MT07b_Link: Story = {
  tags: ['primary'],
  render: () => <UtestLinkView groupName={group} defaultDate="2026-12-05" onSubmit={noop} />,
};
export const MT07b_LinkError: Story = {
  render: () => (
    <UtestLinkView
      groupName={group}
      defaultDate="2026-12-05"
      error="utest testi topilmadi. Kodni tekshiring — test aynan sizning utest akkauntingizda yaratilgan boʻlishi kerak."
      onSubmit={noop}
    />
  ),
};
export const MT08_UtestSynced: Story = {
  tags: ['primary'],
  render: () => (
    <div className="p-2">
      <UtestPanel
        code="K7M2QX"
        link={link}
        syncedAt={new Date('2026-12-05T14:30:00+05:00')}
        canRefresh
        result={{
          imported: 12,
          updated: 1,
          unchanged: 3,
          unmatched: [{ name: 'Begona Bola' }, { name: 'Ulanmagan Oʻquvchi' }],
          hidden: false,
          syncedAt: '2026-12-05T09:30:00.000Z',
        }}
        onRefresh={noop}
      />
    </div>
  ),
};
export const MT08_UtestHidden: Story = {
  render: () => (
    <div className="p-2">
      <UtestPanel
        code="K7M2QX"
        link={link}
        syncedAt={null}
        canRefresh
        result={{
          imported: 0,
          updated: 0,
          unchanged: 0,
          unmatched: [],
          hidden: true,
          syncedAt: '',
        }}
        onRefresh={noop}
      />
    </div>
  ),
};
export const MT08_UtestPublished: Story = {
  render: () => (
    <div className="p-2">
      <UtestPanel
        code="K7M2QX"
        link={link}
        syncedAt={new Date('2026-12-05T14:30:00+05:00')}
        canRefresh={false}
        onRefresh={noop}
      />
    </div>
  ),
};
