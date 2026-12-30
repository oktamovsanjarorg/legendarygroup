import type { ExcelImportView } from '@lg/contracts';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { stateStories } from '../story-kit.js';
import { ExcelImportPageView } from './excel-import.js';
import { EXCEL_VIEW } from './excel-mock.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-08 Excel fayldagi test natijalari (T-586)' };
export default meta;
type Story = StoryObj<typeof meta>;

const story = (over: Partial<ExcelImportView> = {}, errors: string[] = []): Story => ({
  render: () => (
    <ExcelImportPageView
      view={{ ...EXCEL_VIEW, ...over }}
      today="2026-12-30"
      decisions={new Map()}
      onDecide={noop}
      onReplace={noop}
      online
      busy={false}
      errors={errors}
      onUpdate={noop}
      onSave={noop}
      onOpenTest={noop}
    />
  ),
});
const NOBODY = { matched: [], suggested: [], unmatched: [] };

/** T-591: ikki guruh bitta faylda, bir xil ismli ikkitadan biri soʻraladi, begona ustozniki. */
const G1 = 'Kimyo (1-guruh)';
const G2 = 'Kimyo (2-guruh)';
const TWO_GROUPS: Partial<ExcelImportView> = {
  rowCount: 9,
  groups: [
    { id: 'g2', name: G2, count: 4 },
    { id: 'g1', name: G1, count: 2 },
  ],
  groupOptions: [],
  preview: {
    matched: EXCEL_VIEW.preview.matched.map((m, i) => ({ ...m, groupName: i % 3 ? G2 : G1 })),
    suggested: [],
    unmatched: [
      {
        rowNumber: 9,
        rawIdentifier: 'Salimov Ozodbek',
        reason: 'AMBIGUOUS_NAME',
        score: 18,
        sectionScores: [],
        candidates: [
          { studentId: 's8', studentName: 'Salimov Ozodbek', studentCode: 108, groupName: G1 },
          { studentId: 's9', studentName: 'Salimov Ozodbek', studentCode: 209, groupName: G2 },
        ],
      },
      { rowNumber: 10, rawIdentifier: 'Hakimova Lola', reason: 'OTHER_TEACHER', value: '22' },
    ],
  },
};

export const Review: Story = { tags: ['primary'], ...story() };
export const TwoGroups: Story = story(TWO_GROUPS);
export const Scores: Story = story({
  kind: 'scores',
  questionCount: null,
  maxScore: 100,
  notes: ['MAX_GUESSED', 'UPDATES_TEST'],
});
export const PickGroup: Story = story({ needs: 'group', groups: [], preview: NOBODY });
export const NeedsKey: Story = story(
  {
    needs: 'key',
    kind: 'answers',
    keyTests: [{ id: 't1', title: 'Alkanlar, 1-variant', date: '2026-12-20' }],
  },
  ['7-savolda «z» — variant emas.'],
);
export const SavedLeft: Story = story({
  status: 'saved',
  testId: 't',
  preview: { ...EXCEL_VIEW.preview, matched: [] },
});
export const Duplicate: Story = story({ duplicateOf: { testId: 't', title: 'Kimyo 21-dekabr' } });
export const NoStudents: Story = story({ needs: 'students', groups: [], preview: NOBODY });
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;
