import type { OnlineTestView, TestRaschView, TestResultItem } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { stateStories } from '../story-kit.js';
import { OnlineKeyView } from './online-key.js';
import { OnlinePageView } from './online-page.js';
import { OnlineRasch } from './online-rasch.js';
import { PaperPageView } from './paper-page.js';
import { TESTS_NOW } from './tests-mock.js';

const noop = () => undefined;
const meta: Meta = {
  title: 'miniapp/Ustoz/MT-13–14 Test ichi, kalit va daraja (T-280, T-281, T-541, T-555)',
};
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

const sent: OnlineTestView = {
  id: 't',
  groupId: 'g1',
  targets: { groups: [{ id: 'g1', name: '9-A matematika' }], students: [] },
  title: '5-mavzu: kasrlar',
  date: '2026-12-26',
  mode: 'online',
  questionCount: 5,
  scale: 'percent',
  settings: { variants: 4, timeLimitMin: 20, closesAt: '2026-12-27T15:00:00Z' },
  sections: [],
  fileId: 'f',
  hasQuestions: false,
  keyVersion: 1,
  keyCount: 5,
  state: 'open',
  audience: 11,
  published: false,
  unsentResults: false,
};
const results: TestResultItem[] = ['Rahimov Sardor', 'Toʻrayev Bekzod', 'Yusupov Azizbek'].map(
  (studentName, i) => ({
    id: `r${i}`,
    testId: 't',
    studentId: `s${i}`,
    studentName,
    score: i === 0 ? 5 : 4,
    percentage: i === 0 ? 100 : 80,
    sectionScores: [],
    version: 1,
    createdAt: '',
    updatedAt: '',
  }),
);
const analysis = {
  testId: 't',
  attempts: 3,
  questions: [100, 66.7, 100, 66.7, 100].map((correctPct, i) => ({
    q: i + 1,
    void: false,
    correctPct,
    blankPct: 0,
    discrimination: null,
    options: {},
  })),
  hardest: [2, 4, 1, 3, 5],
};
const page = {
  test: sent,
  analysis,
  results,
  rasch: { ...ready, attempts: 3, preliminary: true, students: students.slice(0, 3) },
  nowMs: TESTS_NOW,
  file: null,
  onRetryResults: noop,
  onOpen: noop,
  onClose: noop,
  onEditKey: noop,
  onWhom: noop,
  onPaper: noop,
  onFile: noop,
};

export const Page: Story = { tags: ['primary'], render: () => <OnlinePageView {...page} /> };
export const PageNobodyDone: Story = {
  render: () => (
    <OnlinePageView
      {...page}
      test={{ ...sent, keyCount: 4 }}
      results={[]}
      analysis={{ ...analysis, attempts: 0, questions: [], hardest: [] }}
      rasch={undefined}
    />
  ),
};
export const PageResultsFailed: Story = {
  render: () => <OnlinePageView {...page} results={undefined} resultsFailed />,
};
/** T-584: natijasi Exceldan kelgan qogʻoz test. */
export const PaperFromExcel: Story = {
  render: () => (
    <PaperPageView
      test={{ ...sent, state: 'draft', fileId: null, settings: { paper: 'marks' } }}
      analysis={analysis}
      results={results}
      resultsFailed={false}
      onRetryResults={noop}
      rasch={page.rasch}
      onTable={noop}
      onEditKey={noop}
      sending={false}
      onSend={noop}
    />
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
