import { miniappMessages as t } from '@lg/i18n';
import {
  DayStrip,
  KpiTile,
  ListItem,
  NowCard,
  type QuickAction,
  QuickActions,
  Section,
  SectionTitle,
  type StripDay,
  ToneIcon,
} from '@lg/ui-tg';
import { CalendarDays, CalendarX2, MessageCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  currentLesson,
  type FamilyLesson,
  firstName,
  inDaysText,
} from '../../data/family-lessons.js';
import { pctText } from '../../data/results-format.js';
import type { StudentStats } from '../../data/student-numbers.js';
import { DeskColumns } from '../common/desk-columns.js';
import { DayLessons } from '../common/family-lessons.js';
import { dayLabel, dayName } from '../staff/calendar-week.js';

const sp = t.studentPanel;
const f = t.familyLessons;
const dot = (...parts: (string | null | false)[]) => parts.filter(Boolean).join(' · ');

/** Koʻk karta: ketayotgan dars yoki keyingisi (tugagani emas). */
function LessonCard({
  l,
  today,
  onClick,
}: {
  l: FamilyLesson;
  today: string;
  onClick: () => void;
}) {
  const now = l.phase === 'now';
  return (
    <NowCard
      label={now ? f.now : f.next}
      when={now ? `${l.start}–${l.end}` : inDaysText(l.date, today)}
      title={l.group}
      subtitle={
        now
          ? dot(l.teacher, l.room)
          : dot(`${dayName(l.date)}, ${dayLabel(l.date)}`, l.start, l.room)
      }
      onClick={onClick}
    />
  );
}

/** Toʻrtta son; hali kelmagan boʻlsa — «…». */
function numberTiles(s: StudentStats | undefined) {
  const wait = { attendance: '…', place: '…', homework: '…', tests: '…' };
  const values = s
    ? {
        attendance: pctText(s.attendance),
        place: s.rank ? sp.place.replace('{n}', String(s.rank.place)) : '—',
        homework: String(s.homework ?? '—'),
        tests: pctText(s.tests),
      }
    : wait;
  const lessons = s && s.charts.counted > 0 ? `${s.charts.came}/${s.charts.counted}` : null;
  return [
    { value: values.attendance, label: dot(sp.attendance, lessons) },
    {
      value: values.place,
      label: s?.rank ? sp.placeOfTile.replace('{n}', String(s.rank.of)) : sp.placeNoneTile,
    },
    { value: values.homework, label: sp.homework },
    { value: values.tests, label: sp.tests },
  ];
}

/** «Qanday oʻqiyapman»: hali hech narsa yoʻq boʻlsa — boʻlim chiqmaydi. */
export function StudentNumbersSection(p: {
  /** `undefined` — hali kelmoqda. */
  stats: StudentStats | undefined;
  onMore: () => void;
}) {
  const s = p.stats;
  if (s && s.attendance === null && s.homework === null && s.tests === null) return null;
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle action={{ label: sp.more, onClick: p.onMore }}>{sp.numbersTitle}</SectionTitle>
      <div className="grid grid-cols-2 gap-2 desk:gap-3">
        {numberTiles(s).map((tile) => (
          <KpiTile key={tile.label} {...tile} />
        ))}
      </div>
    </section>
  );
}

const UPCOMING = 2;

/** Koʻk kartadagidan keyingi darslar; bugungilari oʻz roʻyxatida turibdi. */
function Upcoming(p: { lessons: readonly FamilyLesson[]; today: string; card?: FamilyLesson }) {
  const list = p.lessons.filter((l) => l.date > p.today && l.id !== p.card?.id).slice(0, UPCOMING);
  if (list.length === 0) return null;
  const oneGroup = new Set(p.lessons.map((l) => l.group)).size < 2;
  return (
    <Section title={f.upcoming}>
      {list.map((l) => (
        <ListItem
          key={l.id}
          before={<ToneIcon icon={CalendarDays} tone="blue" />}
          title={`${dayLabel(l.date)}, ${dayName(l.date)?.toLowerCase()}`}
          subtitle={dot(l.start, !oneGroup && l.group, l.room)}
        />
      ))}
    </Section>
  );
}

export interface StudentTodayProps {
  studentName: string;
  today: string;
  /** Hafta qatori. */
  days: readonly StripDay[];
  selected: string;
  onSelect: (date: string) => void;
  lessons: readonly FamilyLesson[];
  onSchedule: () => void;
  /** FR-ATT-7: «Kelolmayman» (M-STU-09). */
  onAbsence: () => void;
  onChat: () => void;
  /** T-263: ochiq testlar. */
  tests?: ReactNode;
  /** T-263: oxirgi natija. */
  lastResult?: ReactNode;
  /** «Qanday oʻqiyapman»; ota-onasi ulanmagan boʻlsa — yoʻq (BR-52). */
  numbers?: ReactNode;
}

const actionsOf = (p: StudentTodayProps): QuickAction[] => [
  {
    key: 'schedule',
    label: sp.actions.schedule,
    icon: CalendarDays,
    tone: 'blue',
    onClick: p.onSchedule,
  },
  {
    key: 'absence',
    label: sp.actions.absence,
    icon: CalendarX2,
    tone: 'red',
    onClick: p.onAbsence,
  },
  { key: 'chat', label: sp.actions.chat, icon: MessageCircle, tone: 'violet', onClick: p.onChat },
];

/** M-STU-01 Bugun (T-564): hafta, keyingi dars, uchta ish, ochiq testlar, kun darslari, natijalar. */
export function StudentTodayView(p: StudentTodayProps) {
  const card = currentLesson(p.lessons);
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:gap-5 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl font-bold break-words text-text">
          {sp.greeting.replace('{name}', firstName(p.studentName))}
        </h1>
        <p className="text-[15px] text-text-muted">
          {dayName(p.today)}, {dayLabel(p.today)}
        </p>
      </header>
      <DayStrip days={p.days} selected={p.selected} today={p.today} onSelect={p.onSelect} />
      {card && <LessonCard l={card} today={p.today} onClick={p.onSchedule} />}
      <QuickActions items={actionsOf(p)} />
      <div className="pt-1 desk:pt-0">
        <DeskColumns
          left={
            <>
              {p.tests}
              <DayLessons
                date={p.selected}
                today={p.today}
                lessons={p.lessons}
                emptyToday={sp.noLessonsToday}
              />
              {p.lastResult}
            </>
          }
          right={
            <>
              {p.numbers}
              <Upcoming lessons={p.lessons} today={p.today} card={card} />
            </>
          }
        />
      </div>
    </main>
  );
}
