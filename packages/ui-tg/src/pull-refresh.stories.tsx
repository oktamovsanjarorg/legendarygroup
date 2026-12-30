import type { Meta, StoryObj } from '@storybook/react-vite';
import { PullToRefresh } from './pull-refresh.js';
import { TelegramProvider } from './provider.js';
import { createFakeWebApp } from './testing.js';

const webApp = createFakeWebApp();
webApp.disableVerticalSwipes = () => undefined;

const meta: Meta<typeof PullToRefresh> = {
  title: 'PullToRefresh',
  component: PullToRefresh,
  decorators: [
    (Story) => (
      <TelegramProvider webApp={webApp}>
        <Story />
      </TelegramProvider>
    ),
  ],
};
export default meta;

/** Faqat teginishda ishlaydi (brauzerda qurilma rejimi). */
export const Default: StoryObj<typeof PullToRefresh> = {
  args: {
    onRefresh: () => new Promise((ok) => setTimeout(ok, 1500, null)),
    children: <p className="p-4 text-base text-text">Pastga torting</p>,
  },
};
