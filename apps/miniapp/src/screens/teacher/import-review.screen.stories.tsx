import type { Meta, StoryObj } from '@storybook/react-vite';
import { ImportReview } from './import-review.js';
import { IMPORT_RESOLVED, IMPORT_ROWS } from './mock-more.js';

const meta: Meta = { title: 'miniapp/Ustoz/MT-08 Excel natijalarini koʻrib chiqish (T-588)' };
export default meta;
type Story = StoryObj<typeof meta>;

const story = (rows: typeof IMPORT_ROWS): Story => ({
  render: () => (
    <main className="flex flex-col gap-3.5 px-3.5 py-3">
      <ImportReview
        rows={rows}
        maxScore={40}
        file={{ name: '21-dekabr.xlsx', count: rows.length, onReplace: () => undefined }}
        onDecide={() => undefined}
      />
    </main>
  ),
});

export const Questions: Story = { tags: ['primary'], ...story(IMPORT_ROWS) };
export const Resolved: Story = story(IMPORT_RESOLVED);
