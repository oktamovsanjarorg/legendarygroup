import { miniappMessages as t } from '@lg/i18n';
import type { IconTone } from '@lg/ui-tg';
import {
  CalendarDays,
  CircleDollarSign,
  LogIn,
  type LucideIcon,
  MessageCircle,
  QrCode,
  Settings,
  Undo2,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import type { HelpSectionView } from './staff-help.js';

export type HelpItemView = HelpSectionView['items'][number];

interface Look {
  icon: LucideIcon;
  tone: IconTone;
}

export const HELP_LOOKS: Record<string, Look> = {
  kirish: { icon: LogIn, tone: 'teal' },
  oquvchilar: { icon: Users, tone: 'indigo' },
  pul: { icon: CircleDollarSign, tone: 'green' },
  darslar: { icon: CalendarDays, tone: 'blue' },
  aloqa: { icon: MessageCircle, tone: 'teal' },
  boshqaruv: { icon: Settings, tone: 'slate' },
};

/** «Koʻp soʻraladi» — shu tartibda; ruxsati yoʻgʻi chiqmaydi. */
export const POPULAR = ['oquvchi-qoshish', 'ota-ona', 'tolov', 'storno'] as const;

const POPULAR_LOOKS: Record<string, Look> = {
  'oquvchi-qoshish': { icon: UserPlus, tone: 'violet' },
  'ota-ona': { icon: QrCode, tone: 'blue' },
  tolov: { icon: Wallet, tone: 'green' },
  storno: { icon: Undo2, tone: 'red' },
};

export const popularLook = (id: string): Look =>
  POPULAR_LOOKS[id] ?? { icon: Users, tone: 'slate' };

export const popularTitle = (id: string): string =>
  (t.staffHelp.popularTitles as Record<string, string>)[id] ?? id;
