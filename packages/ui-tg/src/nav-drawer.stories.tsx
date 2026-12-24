import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  BookOpen,
  CalendarCheck,
  BarChart3,
  HandCoins,
  MessageCircle,
  Percent,
  Settings,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { NavDrawer } from './nav-drawer.js';
import type { SideNavGroup } from './side-nav.js';

const meta = { title: 'ui-tg/NavDrawer' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Telefondagi «☰» paneli: koʻp ishlatiladigani tepada, qolgani sarlavhali boʻlimlarda (2026-12-15). */
const GROUPS: SideNavGroup[] = [
  {
    key: 'main',
    items: [
      { to: '/', label: 'Bugun', icon: CalendarCheck, tone: 'rose', badge: 3 },
      { to: '/s', label: 'Oʻquvchilar', icon: Users, tone: 'violet' },
      { to: '/ch', label: 'Xabarlar', icon: MessageCircle, tone: 'amber', badge: 2 },
      { to: '/a', label: 'Davomat', icon: UserCheck, tone: 'blue' },
      { to: '/p', label: 'Toʻlov kiritish', icon: Wallet, tone: 'green' },
    ],
  },
  {
    key: 'lessons',
    title: 'Kundalik',
    items: [
      { to: '/g', label: 'Guruhlar', icon: Users, tone: 'blue' },
      { to: '/r', label: 'Natijalar', icon: BarChart3, tone: 'blue' },
    ],
  },
  {
    key: 'money',
    title: 'Pul',
    items: [
      { to: '/pr', label: 'Oylik', icon: HandCoins, tone: 'green' },
      { to: '/d', label: 'Chegirmalar', icon: Percent, tone: 'green' },
    ],
  },
  {
    key: 'setup',
    title: 'Sozlash',
    items: [
      { to: '/c', label: 'Kurslar', icon: BookOpen, tone: 'slate' },
      { to: '/st', label: 'Sozlamalar', icon: Settings, tone: 'slate' },
    ],
  },
  {
    key: 'other',
    title: 'Boshqa boʻlimlar',
    fold: true,
    items: [{ to: '/ai', label: 'AI yordamchi', icon: Sparkles, tone: 'teal' }],
  },
];

export const Open: Story = {
  render: () => (
    <NavDrawer
      open
      onClose={() => undefined}
      groups={GROUPS}
      active="/"
      closeLabel="Yopish"
      onSelect={() => undefined}
      brand={<strong className="text-lg">Legendary</strong>}
    />
  ),
};
