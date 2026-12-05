import type { Meta, StoryObj } from '@storybook/react-vite';
import { ImportColumnsView } from './test-import-columns.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-08a Ustunlarni moslashtirish' };
export default meta;
type Story = StoryObj<typeof meta>;

const headers = ['№', 'Talaba', 'Sinf', 'Natija', 'Grammar', 'Reading'];
const sections = [
  { name: 'Grammar', maxScore: 20 },
  { name: 'Reading', maxScore: 20 },
];

/** FR-GRD-4: titul skaneri fayli — ism 2-ustunda, umumiy 4-da; kod yoʻq. */
export const Default: Story = {
  tags: ['primary'],
  render: () => (
    <ImportColumnsView
      headers={headers}
      sections={sections}
      value={{ code: null, name: 2, score: 4, sections: { Grammar: 5, Reading: 6 } }}
      onApply={noop}
      onCancel={noop}
    />
  ),
};
export const Applying: Story = {
  render: () => (
    <ImportColumnsView
      headers={headers}
      sections={sections}
      value={{ code: null, name: 2, score: 4, sections: { Grammar: 5, Reading: 6 } }}
      loading
      onApply={noop}
      onCancel={noop}
    />
  ),
};
