import type { UnmarkedLessonItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type HeroCell, HeroCard, ListItem, RowButton, Section, ToneIcon } from '@lg/ui-tg';
import { CalendarDays, ChevronDown, Clock } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { DaySummary } from '../../data/attendance-day.js';
import { dayLabel, dayName } from './calendar-week.js';

const d = t.staffDay;
const h = t.staffHome;

/** Belgilanmay qolganlardan nechtasi darrov koʻrinadi; qolgani — «Hammasi». */
const OLD_SHOWN = 5;

const dayTitle = (date: string, today: string) =>
  date === today ? d.today.replace('{day}', dayLabel(date)) : `${dayName(date)}, ${dayLabel(date)}`;

/** Oldingi kunlarda belgilanmay qolgan darslar: yangisidan eskisiga. */
export function OldUnmarked(p: {
  items: readonly UnmarkedLessonItem[];
  onMark: (lessonId: string) => void;
}) {
  const [all, setAll] = useState(false);
  if (p.items.length === 0) return null;
  const at = (l: UnmarkedLessonItem) => `${l.date} ${l.startTime}`;
  const items = [...p.items].sort((a, b) => at(b).localeCompare(at(a)));
  const more = items.length > OLD_SHOWN && !all;
  // Bir guruhning bir kunda ikki darsi qolgan boʻlsa — vaqti bilan ajraladi.
  const twice = (l: UnmarkedLessonItem) =>
    items.filter((x) => x.groupId === l.groupId && x.date === l.date).length > 1;
  return (
    <Section
      title={d.old}
      action={
        more
          ? {
              label: d.oldAll.replace('{n}', String(items.length)),
              onClick: () => setAll(true),
            }
          : undefined
      }
    >
      {(more ? items.slice(0, OLD_SHOWN) : items).map((l) => (
        <ListItem
          key={l.lessonId}
          before={<ToneIcon icon={Clock} tone="amber" />}
          title={l.groupName}
          subtitle={
            // Tor ekranda sana «22-» va «dekabr»ga boʻlinmaydi.
            <>
              {dayName(l.date)}, <span className="inline-block">{dayLabel(l.date)}</span>
              {twice(l) && ` · ${l.startTime}`}
            </>
          }
          after={
            <RowButton
              label={h.markLabel
                .replace('{group}', l.groupName)
                .replace('{time}', `${dayLabel(l.date)} ${l.startTime}`)}
              onClick={() => p.onMark(l.lessonId)}
            >
              {h.mark}
            </RowButton>
          }
        />
      ))}
    </Section>
  );
}

function takenCell(s: DaySummary | undefined, isToday: boolean): HeroCell {
  if (!s) return { key: 'taken', value: '—', label: d.taken };
  if (s.total === 0) return { key: 'taken', value: '0', label: d.noLessons };
  const note = (isToday ? d.ended : d.missed).replace('{n}', String(s.ended));
  return {
    key: 'taken',
    value: `${s.taken}/${s.total}`,
    label: d.taken,
    note: s.ended > 0 ? note : undefined,
  };
}

export interface AttendanceDayViewProps {
  date: string;
  today: string;
  /** Hafta qatori (jadvalni koʻrish ruxsati bilan). */
  week?: ReactNode;
  /** `undefined` — yuklanmoqda. */
  summary: DaySummary | undefined;
  /** Shu oy davomati («89,5%»); `undefined` — koʻrish ruxsati yoʻq. */
  monthPct?: string | undefined;
  /** Oylik davomat, guruhlar boʻyicha. */
  onMonth?: (() => void) | undefined;
  onPickDay: () => void;
  lessons: ReactNode;
  old?: ReactNode;
  absentees?: ReactNode;
}

/** MS-13 Davomat (T-567, FR-ATT-4/5): kun tepada, darslar, belgilanmay qolgani va kelmaganlar. */
export function AttendanceDayView(p: AttendanceDayViewProps) {
  const cells = [takenCell(p.summary, p.date === p.today)];
  if (p.monthPct !== undefined) cells.push({ key: 'month', value: p.monthPct, label: d.monthPct });
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-3 desk:gap-5">
      <header className="flex items-center justify-between gap-3 px-1 desk:px-0">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold text-text">{d.title}</h1>
          <button
            type="button"
            onClick={p.onPickDay}
            aria-label={`${dayTitle(p.date, p.today)}, ${d.pick}`}
            className="-my-2 flex min-h-11 max-w-full items-center gap-1 text-left text-[15px] text-text-muted active:opacity-60"
          >
            <span className="min-w-0">{dayTitle(p.date, p.today)}</span>
            <ChevronDown className="size-4 shrink-0" aria-hidden />
          </button>
        </div>
        {p.onMonth && (
          <button
            type="button"
            onClick={p.onMonth}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-[14px] bg-bg px-3 text-[15px] font-semibold text-text active:bg-surface-alt desk:border desk:border-border"
          >
            <CalendarDays className="size-5 text-link" aria-hidden />
            {d.month}
          </button>
        )}
      </header>
      {p.week}
      <HeroCard cells={cells} />
      <div className="grid grid-cols-1 gap-5 pt-1 desk:grid-cols-2 desk:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          {p.lessons}
          {p.old}
        </div>
        <div className="min-w-0">{p.absentees}</div>
      </div>
    </main>
  );
}
