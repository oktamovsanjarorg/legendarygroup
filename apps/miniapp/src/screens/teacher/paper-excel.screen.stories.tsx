import type { PaperImportPreview, PaperRosterItem } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { OfflineFrame, stateStories } from '../story-kit.js';
import { PaperAnswersView } from './paper-answers.js';
import { PaperBatchSummary, PaperExcelReview, PaperExcelSection } from './paper-excel.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-14b Qogʻoz javoblari (Excel)' };
export default meta;
type Story = StoryObj<typeof meta>;

const score = { rawMilli: '4000', maxMilli: '5000', scaled: null, grade: null, wrong: 1 };
const ROSTER: PaperRosterItem[] = [
  {
    studentId: 's1',
    fullName: 'Aliyev Bek',
    code: 1,
    status: 'submitted',
    answers: 'abcdb',
    score: { ...score, percent: 80, correct: 4, blank: 0 },
  },
  {
    studentId: 's2',
    fullName: 'Karimova Zarina',
    code: 2,
    status: null,
    answers: null,
    score: null,
  },
  { studentId: 's3', fullName: 'Toshev Olim', code: 3, status: null, answers: null, score: null },
];

const PREVIEW: PaperImportPreview = {
  rows: [
    {
      rowNumber: 2,
      studentId: 's1',
      studentName: 'Aliyev Bek',
      matchType: 'code',
      similarity: null,
      answers: 'abcdb',
    },
    {
      rowNumber: 3,
      studentId: 's2',
      studentName: 'Karimova Zarina',
      matchType: 'suggested',
      similarity: 0.82,
      answers: 'ab-da',
    },
  ],
  unmatched: [
    { rowNumber: 4, rawIdentifier: 'Begona Ism', reason: 'STUDENT_NOT_FOUND' },
    { rowNumber: 5, rawIdentifier: '3', reason: '3-savolda «z» — variant emas.' },
  ],
};

const main = (excel: React.ReactNode) => (
  <PaperAnswersView
    title="5-mavzu: kasrlar"
    questionCount={5}
    variants={4}
    roster={ROSTER}
    selectedId={null}
    errors={[]}
    onSelect={noop}
    onSave={noop}
    excel={excel}
  />
);

export const Default: Story = {
  tags: ['primary'],
  render: () => main(<PaperExcelSection onSendTemplate={noop} onFileSelect={noop} />),
};
export const Review: Story = {
  render: () => (
    <PaperExcelReview
      fileName="javoblar.xlsx"
      preview={PREVIEW}
      decisions={new Map()}
      onDecide={noop}
      onSave={noop}
      onCancel={noop}
    />
  ),
};
export const Saved: Story = {
  render: () =>
    main(
      <>
        <PaperBatchSummary
          saved={2}
          failed={[
            {
              name: 'Toshev Olim',
              reason: 'Oʻquvchi hozir testni onlayn yechmoqda — javoblarini keyin kiriting.',
            },
          ]}
        />
        <PaperExcelSection onSendTemplate={noop} onFileSelect={noop} />
      </>,
    ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Offline: Story = {
  render: () => (
    <OfflineFrame>
      {main(<PaperExcelSection onSendTemplate={noop} onFileSelect={noop} />)}
    </OfflineFrame>
  ),
};
export const Forbidden: Story = stateStories.Forbidden;
