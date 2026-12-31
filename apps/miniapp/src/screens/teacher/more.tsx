import { capitalize, formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import { CountBadge, type IconTone, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import {
  Archive,
  BarChart3,
  CalendarDays,
  Coins,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  Settings,
} from 'lucide-react';
import type { PayrollMonth } from './payroll.js';

const m = t.teacherMore;

export type TeacherMoreKey =
  'chat' | 'announce' | 'schedule' | 'results' | 'payroll' | 'archive' | 'settings';

const LOOK: Record<TeacherMoreKey, readonly [LucideIcon, IconTone, string]> = {
  chat: [MessageCircle, 'blue', t.chat.title],
  announce: [Megaphone, 'amber', t.payroll.announce],
  schedule: [CalendarDays, 'violet', m.schedule],
  results: [BarChart3, 'teal', m.results],
  payroll: [Coins, 'green', m.payroll],
  archive: [Archive, 'slate', t.archive.title],
  settings: [Settings, 'slate', m.settings],
};

const GROUPS: readonly (readonly TeacherMoreKey[])[] = [
  ['chat', 'announce'],
  ['schedule', 'results', 'payroll'],
  ['archive', 'settings'],
];

/** «Dekabr, hisoblanyapti» — oxirgi hisoblangan oy. */
const payrollNote = (x: PayrollMonth) =>
  `${capitalize(monthName(x.period))}, ${m.payrollState[x.state]}`;

export interface TeacherMoreProps {
  /** «Karimova Nodira · Ustoz». */
  who: string;
  /** Ruxsati bor bandlar. */
  items: readonly TeacherMoreKey[];
  /** Javob kutayotgan suhbatlar. */
  chat: number;
  /** Oxirgi oylik; `null` — hali hisoblanmagan, `undefined` — yuklanmoqda. */
  payroll: PayrollMonth | null | undefined;
  onOpen: (key: TeacherMoreKey) => void;
}

/** MT-11 Yana (T-557): xabarlar soni bilan birinchi, jadval va oylik shu yerda. */
export function TeacherMoreView({ who, items, chat, payroll, onOpen }: TeacherMoreProps) {
  const extra: Partial<Record<TeacherMoreKey, Partial<Parameters<typeof ListItem>[0]>>> = {
    chat: { subtitle: m.chatHint, after: chat > 0 ? <CountBadge n={chat} /> : undefined },
    announce: { subtitle: m.announceHint },
    payroll: payroll
      ? {
          subtitle: payrollNote(payroll),
          count: formatMoney(payroll.total, { withCurrency: false }),
          chevron: false,
        }
      : { subtitle: payroll === null ? m.payrollNone : undefined },
  };
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{t.tabs.more}</h1>
        <p className="truncate text-base text-text-muted">{who}</p>
      </header>
      {/* Kompyuterda: chapda xabarlar va sozlamalar, oʻngda jadval, natijalar va oylik. */}
      <div className="flex flex-col gap-4 @xl:grid @xl:grid-cols-2 @xl:grid-rows-[auto_1fr] @xl:items-start @xl:gap-5 @xl:[&>:nth-child(2)]:row-span-2">
        {GROUPS.map((keys) => keys.filter((k) => items.includes(k)))
          .filter((keys) => keys.length > 0)
          .map((keys) => (
            <Section key={keys[0]}>
              {keys.map((key) => {
                const [Icon, tone, title] = LOOK[key];
                return (
                  <ListItem
                    key={key}
                    before={<ToneIcon icon={Icon} tone={tone} />}
                    title={title}
                    chevron
                    {...extra[key]}
                    onClick={() => onOpen(key)}
                  />
                );
              })}
            </Section>
          ))}
      </div>
    </main>
  );
}
