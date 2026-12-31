import { miniappMessages as t } from '@lg/i18n';
import { type IconTone, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import {
  Archive,
  Bell,
  Building2,
  CalendarOff,
  CalendarX2,
  Clock,
  Coins,
  CreditCard,
  ListChecks,
  type LucideIcon,
  Percent,
} from 'lucide-react';
import type { SettingsSection } from '../../data/staff-settings.js';
import { Screen } from './form-kit.js';

const c = t.staffSettings;

export type SettingsTarget =
  SettingsSection | 'cards' | 'notices' | 'holidays' | 'archive' | 'start' | 'debtReset';

interface Item {
  key: SettingsTarget;
  icon: LucideIcon;
  tone: IconTone;
  title: string;
}

const MONEY: readonly Item[] = [
  { key: 'cards', icon: CreditCard, tone: 'green', title: c.sections.cards },
  { key: 'billing', icon: Percent, tone: 'amber', title: c.sections.billing },
  { key: 'penalty', icon: CalendarX2, tone: 'rose', title: c.sections.penalty },
];
const CENTER: readonly Item[] = [
  { key: 'center', icon: Building2, tone: 'indigo', title: c.sections.center },
  { key: 'notices', icon: Bell, tone: 'blue', title: t.staffNotices.title },
  { key: 'times', icon: Clock, tone: 'slate', title: c.sections.times },
  { key: 'holidays', icon: CalendarOff, tone: 'teal', title: c.holidays },
  { key: 'archive', icon: Archive, tone: 'slate', title: t.archive.title },
  { key: 'start', icon: ListChecks, tone: 'violet', title: c.start },
];
const RESET: Item = { key: 'debtReset', icon: Coins, tone: 'red', title: t.debtReset.title };

/** Hozirgi holat (kartalar soni, markaz nomi); yuklanmagan yoki xato — menyu shusiz ham ishlaydi. */
export interface SettingsSummary {
  cards: number;
  center: string;
}

const hints = (s: SettingsSummary | undefined): Partial<Record<SettingsTarget, string>> => ({
  notices: t.staffNotices.menuHint,
  debtReset: t.debtReset.menuHint,
  ...(s && {
    center: s.center,
    cards: s.cards === 0 ? c.noCard : c.cardCount.replace('{n}', String(s.cards)),
  }),
});

/** MS-32 Sozlamalar (T-161, T-568): pul, markaz va eng pastda — xavflisi. */
export function SettingsMenuView(p: {
  onOpen: (x: SettingsTarget) => void;
  summary?: SettingsSummary | undefined;
  /** «Hisobni noldan boshlash» — faqat `debt.write_off` (BR-39, T-527). */
  debtReset?: boolean;
}) {
  const hint = hints(p.summary);
  const row = (x: Item) => (
    <ListItem
      key={x.key}
      before={<ToneIcon icon={x.icon} tone={x.tone} />}
      title={x.title}
      subtitle={hint[x.key]}
      chevron
      onClick={() => p.onOpen(x.key)}
    />
  );
  return (
    <Screen title={c.title}>
      <div className="flex flex-col gap-4 desk:grid desk:grid-cols-2 desk:grid-rows-[auto_1fr] desk:items-start desk:gap-x-5">
        <Section title={c.groups.money}>{MONEY.map(row)}</Section>
        <div className="desk:col-start-2 desk:row-span-2 desk:row-start-1">
          <Section title={c.groups.center}>{CENTER.map(row)}</Section>
        </div>
        {p.debtReset && <Section title={c.groups.danger}>{row(RESET)}</Section>}
      </div>
    </Screen>
  );
}
