import type { Meta, StoryObj } from '@storybook/react-vite';
import { InvitePanel, type InvitePanelProps } from './invite-panel.js';

/** Havola + QR paneli (T-558): hamma taklif oynasi shuni ishlatadi. */
const meta: Meta = { title: 'miniapp/Umumiy/Havola va QR (T-558)' };
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;
const panel = (over: Partial<InvitePanelProps> = {}): Story => ({
  render: () => (
    <div className="p-3.5">
      <InvitePanel
        name="Aliyev Vali"
        url="https://t.me/example_bot?start=st_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
        scan="Oʻquvchi telefon kamerasi bilan skanerlaydi."
        note="Bir marta, 7 kun ishlaydi."
        rule="Raqami mos kelsa — oʻzi ulanadi, boʻlmasa siz tasdiqlaysiz."
        onSend={noop}
        {...over}
      />
    </div>
  ),
});

export const Tayyor: Story = panel();
export const Tayyorlanmoqda: Story = panel({ url: null });
export const Xato: Story = panel({ url: null, error: 'Internet yoʻq', onRetry: noop });
/** Uzun ism, izohsiz (xodim havolasi). */
export const UzunIsm: Story = panel({
  name: 'Abdurahmonova Muhabbatxon Zafarjon qizi',
  note: '',
  rule: undefined,
});
