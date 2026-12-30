import type { Meta, StoryObj } from '@storybook/react-vite';
import { stateStories } from '../story-kit.js';
import { IMPORT_RESOLVED, IMPORT_ROWS, SCORE_STUDENTS } from './mock-more.js';
import { ScoreEntryView, type ScoreEntryProps } from './score-entry.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-08 Qogʻoz test: ball kiritish' };
export default meta;
type Story = StoryObj<typeof meta>;

const base: ScoreEntryProps = {
  title: 'Yanvar kirish testi',
  groupNames: ['9-A matematika'],
  maxScore: 100,
  students: SCORE_STUDENTS,
  saved: {},
  sent: false,
  online: true,
  busy: false,
  review: null,
  onSave: noop,
  onFile: noop,
  onTemplate: noop,
  asking: false,
  onAsk: noop,
  onSend: noop,
};
const saved = { s0: 86, s1: 72, s3: 91 };
const file = { fileName: 'natija.xlsx', rowCount: 11, onDecide: noop, onSave: noop };

export const MT08_Empty: Story = {
  tags: ['primary'],
  render: () => <ScoreEntryView {...base} />,
};
export const MT08_Saved: Story = { render: () => <ScoreEntryView {...base} saved={saved} /> };
export const MT08_AskSend: Story = {
  render: () => <ScoreEntryView {...base} saved={saved} asking />,
};
export const MT08_Sent: Story = { render: () => <ScoreEntryView {...base} saved={saved} sent /> };
/** BR-35: noaniq moslik tasdiqlanmaguncha saqlab boʻlmaydi. */
export const MT08_FileNeedsReview: Story = {
  render: () => <ScoreEntryView {...base} review={{ ...file, rows: IMPORT_ROWS }} />,
};
export const MT08_FileReady: Story = {
  render: () => <ScoreEntryView {...base} review={{ ...file, rows: IMPORT_RESOLVED }} />,
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
