import { miniappMessages as t } from '@lg/i18n';
import {
  type ChipTone,
  DayStrip,
  LessonRow,
  type LessonTone,
  ListItem,
  type MarkKind,
  markLabel,
  NowTag,
  Section,
  StatusChip,
  type StripDay,
  useWide,
} from '@lg/ui-tg';
import { FamilyGridView } from './family-grid.js';
import type { FamilyLesson } from '../../data/family-lessons.js';
import { DeskColumns } from './desk-columns.js';
import { dayLabel, dayName, weekRange, WeekSwitch } from '../staff/calendar-week.js';

const f = t.familyLessons;

const MARK_TONES: Record<Exclude<MarkKind, 'none'>, ChipTone> = {
  present: 'success',
  late: 'warning',
  absent: 'danger',
  excused: 'muted',
};

function State({ l }: { l: FamilyLesson }) {
  if (l.mark)
    return <StatusChip tone={MARK_TONES[l.mark.status]}>{markLabel(l.mark.status)}</StatusChip>;
  if (l.phase === 'now') return <NowTag>{f.nowTag}</NowTag>;
  return l.phase === 'past' ? <StatusChip tone="muted">{f.ended}</StatusChip> : null;
}

const toneOf = (l: FamilyLesson): LessonTone =>
  l.phase === 'now' ? 'now' : l.mark?.status === 'present' ? 'done' : 'idle';

/** «Karimova Nodira · 1-xona»; «1-xona» chiziqchasidan boʻlinmaydi. */
const Place = ({ l }: { l: FamilyLesson }) => (
  <>
    {l.teacher}
    {l.teacher && l.room && ' · '}
    <span className="whitespace-nowrap">{l.room}</span>
  </>
);

const FamilyLessonRow = ({ l }: { l: FamilyLesson }) => (
  <LessonRow
    start={l.start}
    end={l.end}
    title={l.group}
    subtitle={<Place l={l} />}
    tone={toneOf(l)}
    after={<State l={l} />}
  />
);

/** Tanlangan kun darslari; dars yoʻq boʻlsa — bir qator yozuv. */
export function DayLessons(p: {
  date: string;
  today: string;
  lessons: readonly FamilyLesson[];
  /** Bugun dars yoʻq boʻlsa. */
  emptyToday: string;
}) {
  const isToday = p.date === p.today;
  const list = p.lessons.filter((l) => l.date === p.date);
  return (
    <Section title={isToday ? f.todayTitle : `${dayName(p.date)}, ${dayLabel(p.date)}`}>
      {list.length === 0 ? (
        <ListItem
          title={
            <span className="font-normal text-text-muted">
              {isToday ? p.emptyToday : f.emptyDay}
            </span>
          }
        />
      ) : (
        list.map((l) => <FamilyLessonRow key={l.id} l={l} />)
      )}
    </Section>
  );
}

export interface FamilyScheduleProps {
  /** Ota-onada — farzand ismi. */
  subtitle?: string | undefined;
  today: string;
  days: readonly StripDay[];
  selected: string;
  lessons: readonly FamilyLesson[];
  onSelect: (date: string) => void;
  onWeek: (step: -1 | 1) => void;
  onToday: () => void;
}

/** Hafta sonlari: «Bu hafta 3 ta dars · 1 tasi qoldi»; boshqa haftada — faqat soni. */
function weekFacts(p: FamilyScheduleProps, current: boolean): string {
  if (p.lessons.length === 0) return f.emptyWeek;
  const left = p.lessons.filter((l) => l.phase !== 'past').length;
  const count = (current ? f.thisWeek : f.week).replace('{n}', String(p.lessons.length));
  return current && left > 0 ? `${count} · ${f.left.replace('{n}', String(left))}` : count;
}

/** M-STU-02 / MG-10 Dars jadvali: hafta, darsli kunlar va tanlangan kun darslari. */
export function FamilyScheduleView(p: FamilyScheduleProps) {
  const wide = useWide();
  const current = p.days.some((d) => d.date === p.today);
  const first = p.days[0]?.date ?? p.selected;
  const last = p.days.at(-1)?.date ?? p.selected;
  if (wide) return <FamilyGridView {...p} />;
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:@container">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 px-1">
          <h1 className="text-2xl font-bold text-text">{f.scheduleTitle}</h1>
          {p.subtitle && <p className="text-[15px] text-text-muted">{p.subtitle}</p>}
        </div>
        <WeekSwitch
          label={weekRange(first, last)}
          showToday={!current}
          onToday={p.onToday}
          onWeek={p.onWeek}
        />
      </header>
      <DeskColumns
        tight
        left={
          <>
            <DayStrip days={p.days} selected={p.selected} today={p.today} onSelect={p.onSelect} />
            <p className="px-1 text-[15px] text-text-muted">{weekFacts(p, current)}</p>
          </>
        }
        right={
          <DayLessons
            date={p.selected}
            today={p.today}
            lessons={p.lessons}
            emptyToday={t.childHome.todayNoLesson}
          />
        }
      />
    </main>
  );
}
