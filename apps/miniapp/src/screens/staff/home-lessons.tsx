import { miniappMessages as t } from '@lg/i18n';
import {
  LessonRow,
  type LessonTone,
  ListItem,
  NowTag,
  RowButton,
  Section,
  Skeleton,
} from '@lg/ui-tg';
import { Fragment } from 'react';
import type { HomeLesson, HomeLessonState } from '../../data/home-lessons.js';
import { dayLabel } from './calendar-week.js';

const h = t.staffHome;
const a = t.staffAttendance;

const TONE: Record<HomeLessonState, LessonTone> = {
  mark: 'attention',
  now: 'now',
  marked: 'done',
  later: 'idle',
  cancelled: 'idle',
  noStudents: 'idle',
  ended: 'idle',
};

const TEXT: Partial<Record<HomeLessonState, string>> = {
  later: h.later,
  cancelled: a.cancelled,
  noStudents: a.noStudents,
  ended: h.ended,
};

type AfterProps = { l: HomeLesson; markNow: boolean; onMark: () => void };

function After({ l, markNow, onMark }: AfterProps) {
  if (l.state === 'mark' || (markNow && l.state === 'now'))
    return (
      <RowButton
        label={h.markLabel.replace('{group}', l.group).replace('{time}', l.start)}
        onClick={onMark}
      >
        {h.mark}
      </RowButton>
    );
  if (l.state === 'now') return <NowTag>{h.now}</NowTag>;
  if (l.state === 'marked')
    return (
      <span className="font-semibold text-success">
        {a.marked.replace('{p}', String(l.came)).replace('{n}', String(l.expected))}
      </span>
    );
  return <>{TEXT[l.state]}</>;
}

const where = (l: HomeLesson): string[] => [
  l.teacher ?? t.staffGroups.noTeacher,
  ...(l.room ? [l.room] : []),
];

/** «Karimova Nodira · 1-xona»: har boʻlagi yaxlit — «2-» va «xona» ikki qatorga boʻlinmaydi. */
const Parts = ({ items }: { items: readonly string[] }) =>
  items.map((x, i) => (
    <Fragment key={x}>
      {i > 0 && ' · '}
      <span className="inline-block max-w-full truncate align-bottom">{x}</span>
    </Fragment>
  ));

export interface HomeLessonsProps<L extends HomeLesson> {
  date: string;
  today: string;
  lessons: readonly L[] | undefined;
  failed: boolean;
  onRetry: () => void;
  /** Davomat sahifasi — «Belgilash». */
  onMark: (id: string) => void;
  /** Dars sahifasi — qatorning oʻzi. */
  onOpen: (id: string) => void;
  /** Guruh nomi tagidagi qator; standart — ustoz va xona. */
  note?: (l: L) => readonly string[];
  /** Ketayotgan darsda ham «Belgilash» (standart — «Hozir»). */
  markNow?: boolean;
  /** «Jadval» — ruxsati boʻlsa. */
  onSchedule?: (() => void) | undefined;
  /** Kompyuterda oʻngda ochiq turgan dars. */
  openId?: string | undefined;
}

/** «Bugungi darslar» (T-551): qatorning oʻzida davomat holati va «Belgilash». */
export function HomeLessons<L extends HomeLesson>(p: HomeLessonsProps<L>) {
  const isToday = p.date === p.today;
  const title = isToday ? h.lessons : h.lessonsOn.replace('{day}', dayLabel(p.date));
  return (
    <Section title={title} action={p.onSchedule && { label: h.schedule, onClick: p.onSchedule }}>
      {p.failed && (
        <ListItem
          title={h.failed}
          after={
            <RowButton tone="soft" onClick={p.onRetry}>
              {t.states.retry}
            </RowButton>
          }
        />
      )}
      {!p.failed && !p.lessons && (
        <li role="status" aria-label={t.states.loading} className="flex flex-col gap-2 p-3.5">
          <Skeleton className="h-10 w-full bg-surface" />
          <Skeleton className="h-10 w-full bg-surface" />
        </li>
      )}
      {p.lessons?.length === 0 && (
        <li className="px-3.5 py-4 text-base text-text-muted">
          {isToday ? h.emptyToday : h.empty}
        </li>
      )}
      {p.lessons?.map((l) => (
        <LessonRow
          key={l.id}
          start={l.start}
          end={l.end}
          title={l.group}
          subtitle={<Parts items={(p.note ?? where)(l)} />}
          tone={TONE[l.state]}
          after={<After l={l} markNow={p.markNow ?? false} onMark={() => p.onMark(l.id)} />}
          onClick={() => p.onOpen(l.id)}
          selected={l.id === p.openId}
        />
      ))}
    </Section>
  );
}
