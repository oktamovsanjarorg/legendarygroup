import type { TestRaschView } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { OnlineKeyView } from './online-key.js';
import { OnlineRasch } from './online-rasch.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-13–14 Kalit va daraja (T-280, T-281, T-541)' };
export default meta;
type Story = StoryObj<typeof meta>;

export const KeyWithWritten: Story = {
  tags: ['primary'],
  render: () => (
    <OnlineKeyView
      title="Mavzu 5 — DTM sinov"
      questionCount={12}
      variants={4}
      initial="abcdabcd"
      writtenCount={4}
      initialWritten={'9: 12,5\n10: Navoiy | Navoi'}
      isDraft
      errors={['Yozma savollar kaliti yoʻq: 11, 12-savol.']}
      onSave={noop}
    />
  ),
};

const students = Array.from({ length: 6 }, (_, i) => ({
  studentId: `s${i}`,
  studentName:
    [
      'Aliyev Vali',
      'Karimova Zilola',
      'Rahimov Jasur',
      'Toshmatova Nodira',
      'Usmonov Bekzod',
      'Yusupova Madina',
    ][i] ?? null,
  standardScore: [74.2, 66.8, 58.1, 51.4, 47.3, 39.9][i] as number,
  level: (['A+', 'A', 'B', 'C+', 'C', null] as const)[i] ?? null,
}));
const ready: TestRaschView = {
  testId: 't',
  state: 'ok',
  legacy: false,
  attempts: 34,
  ready: true,
  needed: 1,
  preliminary: false,
  calibrateAt: 30,
  testPartOnly: false,
  students,
};

export const RaschReady: Story = { render: () => <OnlineRasch rasch={ready} /> };
/** 30 dan kam topshirgan, kimyo (yozma qismi bor). */
export const RaschPreliminary: Story = {
  render: () => (
    <OnlineRasch rasch={{ ...ready, attempts: 6, preliminary: true, testPartOnly: true }} />
  ),
};
export const RaschNoSubject: Story = {
  render: () => (
    <OnlineRasch
      rasch={{ ...ready, state: 'no_subject', ready: false, attempts: 6, students: [] }}
    />
  ),
};
/** T-541 gacha tugagan test: oldingi hisob va matn. */
export const RaschLegacy: Story = {
  render: () => <OnlineRasch rasch={{ ...ready, legacy: true, needed: 15, attempts: 18 }} />,
};
