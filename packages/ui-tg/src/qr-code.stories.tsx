import type { Meta, StoryObj } from '@storybook/react-vite';
import { QrCode } from './qr-code.js';

/** Havolaning QR'i (T-558). Bosilsa — butun ekranga. */
const meta = { title: 'ui-tg/QrCode' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const qr = (value: string) => (
  <div className="p-6">
    <QrCode
      value={value}
      label="QR: Aliyev Vali"
      title="Aliyev Vali"
      closeLabel="Yopish"
      failedText="QR chizilmadi. Havolani yuboring."
    />
  </div>
);

export const Havola: Story = {
  render: () => qr('https://t.me/example_bot?start=st_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'),
};
/** QR'ga sigʻmaydigan matn — oʻrniga izoh chiqadi, tugmalar ishlayveradi. */
export const Chizilmadi: Story = { render: () => qr('x'.repeat(4000)) };
