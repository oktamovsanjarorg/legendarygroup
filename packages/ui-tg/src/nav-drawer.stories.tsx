import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  BookOpen,
  CalendarCheck,
  HandCoins,
  Megaphone,
  MessageCircle,
  Percent,
  Settings,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { NavDrawer } from './nav-drawer.js';
import type { SideNavGroup } from './side-nav.js';

const meta = { title: 'ui-tg/NavDrawer' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Telefondagi «☰» paneli: har boʻlim oʻz rangida (egasi, 2026-12-15). */
const GROUPS: SideNavGroup[] = [
  {
    key: 'main',
    items: [
      { to: '/', label: 'Bugun', icon: CalendarCheck, tone: 'rose', badge: 3 },
      { to: '/s', label: 'Oʻquvchilar', icon: Users, tone: 'violet' },
      { to: '/a', label: 'Davomat', icon: UserCheck, tone: 'blue' },
      { to: '/p', label: 'Toʻlov kiritish', icon: Wallet, tone: 'green' },
    ],
  },
  {
    key: 'admission',
    title: 'Qabul',
    items: [{ to: '/n', label: 'Yangi oʻquvchi', icon: UserPlus, tone: 'violet' }],
  },
  {
    key: 'lessons',
    title: 'Darslar',
    items: [{ to: '/c', label: 'Kurslar', icon: BookOpen, tone: 'blue' }],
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
    key: 'comms',
    title: 'Aloqa',
    items: [
      { to: '/ch', label: 'Xabarlar', icon: MessageCircle, tone: 'amber', badge: 2 },
      { to: '/an', label: 'Eʼlonlar', icon: Megaphone, tone: 'amber' },
    ],
  },
  {
    key: 'self',
    title: 'Yordam',
    items: [
      { to: '/ai', label: 'AI yordamchi', icon: Sparkles, tone: 'teal' },
      { to: '/st', label: 'Sozlamalar', icon: Settings, tone: 'slate' },
    ],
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
