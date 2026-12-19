import type { TestRaschView } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { OnlineCreateView } from './online-create.js';
import { OnlineKeyView } from './online-key.js';
import { OnlineRasch } from './online-rasch.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-12…14 Onlayn test (T-280, T-281)' };
export default meta;
type Story = StoryObj<typeof meta>;

export const CreateWithTemplates: Story = {
  tags: ['primary'],
  render: () => (
    <OnlineCreateView
      groupName="Matematika — A guruh"
      valid={() => true}
      onSubmit={noop}
      last={{
        title: '',
        questions: '30',
        variants: '4',
        timeLimit: '45',
        closesAt: '',
        template: 'simple',
        written: '',
      }}
      initial={{
        title: 'Mavzu 5 — DTM sinov',
        questions: '90',
        variants: '4',
        timeLimit: '180',
        closesAt: '',
        template: 'dtm',
        written: '5',
      }}
    />
  ),
};

export const KeyWithWritten: Story = {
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
const ready: TestRaschView = { testId: 't', attempts: 18, ready: true, needed: 15, students };

export const RaschReady: Story = { render: () => <OnlineRasch rasch={ready} /> };
export const RaschNotReady: Story = {
  render: () => <OnlineRasch rasch={{ ...ready, ready: false, attempts: 9, students: [] }} />,
};
