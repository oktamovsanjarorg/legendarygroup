import type { Meta, StoryObj } from '@storybook/react-vite';
import { Section } from '@lg/ui-tg';
import type { TitulCode } from '../../data/titul-code.js';
import { TitulCodeRow } from './titul-code-row.js';
import { TitulCodes, TitulCodeSheet } from './titul-codes.js';

const meta: Meta = { title: 'miniapp/Xodim/Titul kodi (T-554)' };
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;
const row = (over: Partial<TitulCode>): TitulCode => ({
  text: '115',
  state: 'ready',
  takenBy: null,
  code: 115,
  onText: noop,
  ...over,
});
const ROWS: Partial<TitulCode>[] = [
  {},
  { text: '' },
  { text: '104', state: 'own', code: 104 },
  { text: '120', state: 'typed' },
  { text: '114', state: 'taken', takenBy: 'Abdurahmonova Muhabbat' },
  { text: '0', state: 'bad' },
  { text: '', state: 'loading', code: null },
  { text: '', state: 'full', code: null },
  { text: '', state: 'noTeacher', code: null },
];

export const Holatlar: Story = {
  render: () => (
    <div className="flex flex-col gap-3 p-3.5">
      {ROWS.map((r) => (
        <Section key={`${r.state}${r.text}`}>
          <TitulCodeRow {...row(r)} />
        </Section>
      ))}
    </div>
  ),
};

const item = (id: string, group: string, code: number | null) => ({
  teacherId: id,
  teacherName: 'Karimova Nodira',
  groups: [{ id, name: group }],
  code,
});
export const Karta: Story = {
  render: () => (
    <div className="flex flex-col gap-4 p-3.5">
      <TitulCodes items={[item('a', '9-A matematika', 115)]} onEdit={noop} />
      <TitulCodes
        items={[item('a', '9-A matematika', 115), item('b', 'Ingliz tili B1', null)]}
        onEdit={noop}
      />
      <TitulCodes items={[item('a', '9-A matematika', 115)]} />
    </div>
  ),
};
export const Oyna: Story = {
  render: () => (
    <TitulCodeSheet
      view={row({ text: '114', state: 'taken', takenBy: 'Aliyev Vali' })}
      disabled
      onSave={noop}
      onClose={noop}
    />
  ),
};
