import { formatDate, formatDateShort, formatTime, miniappMessages as t } from '@lg/i18n';
import {
  ChildSwitcher,
  type ChildTab,
  EmptyState,
  InlineButton,
  ListItem,
  MoneyText,
  Section,
  PrimaryButton,
} from '@lg/ui-tg';
import { CalendarClock, CheckCircle2, Clock4, FileText, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PaidRow } from '../../data/paid-months.js';
import type { LessonInfo } from '../teacher/lesson-header.js';

export type ChildToday =
  | { kind: 'present' }
  | { kind: 'absent' }
  | { kind: 'late'; minutes: number }
  | { kind: 'excused' }
  | { kind: 'pending'; at: Date }
  | { kind: 'none' };

export interface ChildSummary {
  id: string;
  name: string;
  today: ChildToday;
  next?: LessonInfo;
  /** BR-20: > 0 — qarz, < 0 — avans (oldindan to'langan). `null` — moliyasiz koʻrish (ustoz). */
  debt: bigint | null;
  dueDate?: Date;
  /** T-529: «Dekabr toʻlangan»; yoʻq yoki moliyasiz koʻrish — `null`. */
  paid?: PaidRow | null;
}

const TODAY: Record<ChildToday['kind'], { icon: ReactNode; tone: string }> = {
  present: {
    icon: <CheckCircle2 className="size-7" aria-hidden />,
    tone: 'bg-success-bg text-success',
  },
  absent: { icon: <XCircle className="size-7" aria-hidden />, tone: 'bg-danger-bg text-danger' },
  late: { icon: <Clock4 className="size-7" aria-hidden />, tone: 'bg-warning-bg text-warning' },
  excused: {
    icon: <FileText className="size-7" aria-hidden />,
    tone: 'bg-surface-alt text-text-muted',
  },
  pending: { icon: <CalendarClock className="size-7" aria-hidden />, tone: 'bg-bg text-text' },
  none: { icon: <CalendarClock className="size-7" aria-hidden />, tone: 'bg-bg text-text-muted' },
};

function todayText(s: ChildToday): string {
  switch (s.kind) {
    case 'present':
      return t.childHome.todayCame;
    case 'absent':
      return t.childHome.todayAbsent;
    case 'late':
      return t.childHome.todayLate.replace('{n}', String(s.minutes));
    case 'excused':
      return t.childHome.todayExcused;
    case 'pending':
      return t.childHome.todayPending.replace('{time}', formatTime(s.at));
    case 'none':
      return t.childHome.todayNoLesson;
  }
}

export function BalanceCard({ debt, dueDate }: { debt: bigint; dueDate?: Date }) {
  const label =
    debt > 0n ? t.childHome.debt : debt < 0n ? t.childHome.advance : t.childHome.balance;
  return (
    <div className={`flex flex-col gap-1 rounded-xl p-4 ${debt > 0n ? 'bg-danger-bg' : 'bg-bg'}`}>
      <span className="text-sm text-text-muted">{label}</span>
      {debt === 0n ? (
        <span className="text-xl font-semibold text-success">{t.childHome.settled}</span>
      ) : (
        // Yorliq («Qarz» / «Oldindan toʻlangan») yonida — minussiz; qarz qizil.
        <MoneyText
          amount={debt > 0n ? debt : -debt}
          owed={debt > 0n}
          className="text-2xl font-bold"
        />
      )}
      {debt > 0n && dueDate && (
        <span className="text-sm text-danger">
          {t.childHome.dueBy.replace('{date}', formatDateShort(dueDate))}
        </span>
      )}
    </div>
  );
}

/** Bugungi holat kartasi; dars yoʻq boʻlsa — keyingi dars vaqti (42-band). */
export function TodayCard({ s, next }: { s: ChildToday; next?: LessonInfo }) {
  const today = TODAY[s.kind];
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-4 ${today.tone}`}>
      {today.icon}
      <span className="flex flex-col">
        <span className="text-xl font-semibold">{todayText(s)}</span>
        {s.kind === 'none' && next && (
          <span className="text-base">
            {t.childHome.nextLesson}: {formatDate(next.startsAt, { withYear: false })},{' '}
            {formatTime(next.startsAt)}
          </span>
        )}
      </span>
    </div>
  );
}

/** Eng yangi test yoki baho (T-227). */
export interface LastResult {
  title: string;
  date: Date;
  value: string;
}

function LastResultSection({ r, onOpen }: { r: LastResult; onOpen?: () => void }) {
  return (
    <Section title={t.childHome.lastResult}>
      <ListItem
        title={r.title}
        subtitle={formatDateShort(r.date)}
        after={<span className="text-lg font-semibold tabular-nums text-text">{r.value}</span>}
        chevron
        onClick={onOpen}
      />
    </Section>
  );
}

interface Props {
  items: readonly ChildSummary[];
  selected: string;
  onSelect: (id: string) => void;
  onPay: () => void;
  /** Tanlangan farzandniki; hali natija yoʻq — blok chiqmaydi. */
  last?: LastResult;
  onResults?: () => void;
  /** MG-12: «💬 Markazga yozish» (ADR 0012). */
  onChat?: () => void;
}

/** MG-01 Asosiy: farzand holati bir qarashda; qarz bo'lsa — «To'lash» (tab ildizi, Q-113) → MG-06. */
export function GuardianHomeView(p: Props) {
  const { items, selected, onSelect, onPay, last, onResults, onChat } = p;
  const child = items.find((c) => c.id === selected) ?? items[0];
  if (!child)
    return <EmptyState title={t.childHome.noChildren} hint={t.childHome.noChildrenHint} />;
  const tabs: ChildTab[] = items.map((c) => ({ id: c.id, name: c.name.split(' ')[1] ?? c.name }));
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-3">
      <ChildSwitcher items={tabs} selected={child.id} onSelect={onSelect} label={t.gtabs.home} />
      <h1 className="px-1 text-2xl font-bold text-text">{child.name}</h1>
      <TodayCard s={child.today} />
      {child.next && (
        <Section title={t.childHome.nextLesson}>
          <ListItem
            title={child.next.groupName}
            subtitle={`${formatDate(child.next.startsAt, { withYear: false })}, ${formatTime(child.next.startsAt)} · ${child.next.room}`}
          />
        </Section>
      )}
      {child.debt !== null && <BalanceCard debt={child.debt} dueDate={child.dueDate} />}
      {child.debt !== null && child.debt > 0n && (
        <PrimaryButton onClick={onPay}>{t.childHome.pay}</PrimaryButton>
      )}
      {last && <LastResultSection r={last} onOpen={onResults} />}
      {onChat && <InlineButton onClick={onChat}>{t.chat.mine.open}</InlineButton>}
    </main>
  );
}
