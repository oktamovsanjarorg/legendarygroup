import type { Meta, StoryObj } from '@storybook/react-vite';
import { BottomSheet } from './bottom-sheet.js';
import { SaveBar } from './save-bar.js';
import { PrimaryButton } from './states.js';

const meta: Meta = { title: 'ui-tg/BottomSheet va SaveBar', tags: ['autodocs'] };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;

export const Sheet: Story = {
  render: () => (
    <BottomSheet label="Berdiyev Islom" onClose={noop}>
      <h2 className="text-lg font-semibold">Berdiyev Islom</h2>
      <PrimaryButton onClick={noop}>Tayyor</PrimaryButton>
    </BottomSheet>
  ),
};
export const Save: Story = {
  render: () => <SaveBar onClick={noop}>Saqlash · 10/11 keldi, 2 baho</SaveBar>,
};
export const Saving: Story = {
  render: () => (
    <SaveBar loading onClick={noop}>
      Saqlash · 10/11 keldi, 2 baho
    </SaveBar>
  ),
};
