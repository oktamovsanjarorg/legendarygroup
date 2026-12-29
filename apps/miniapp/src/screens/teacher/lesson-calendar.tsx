import type { GroupLessonDay } from '@lg/contracts';
import { capitalize, formatPeriod, miniappMessages as t } from '@lg/i18n';
import { BottomSheet, DateBar, MonthPicker } from '@lg/ui-tg';
import { useMemo, useState } from 'react';
import { shiftPeriod } from '../../data/staff-finance.js';
import { dayLabel } from '../staff/calendar-week.js';
import { calendarDays, type OpenLesson } from './lesson-days.js';

const d = t.lessonDays;

const Legend = ({ tone, text }: { tone: string; text: string }) => (
  <span className="flex items-center gap-1.5">
    <span aria-hidden className={`size-3.5 rounded-full ${tone}`} />
    {text}
  </span>
);

/** Bir kunda bir nechta dars: vaqti bilan tanlanadi. */
function Times(p: {
  date: string;
  lessons: readonly GroupLessonDay[];
  open: string;
  onPick: (l: GroupLessonDay) => void;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <p className="px-1 text-[15px] text-text-muted">
        {d.which.replace('{day}', dayLabel(p.date))}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {p.lessons.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l.id === p.open}
            onClick={() => p.onPick(l)}
            className={`min-h-11 rounded-[14px] px-2 py-1 text-[15px] leading-tight font-semibold tabular-nums ${l.id === p.open ? 'bg-primary text-primary-text' : l.state === 'unmarked' ? 'bg-danger-bg text-danger' : 'bg-primary/10 text-text'}`}
          >
            {l.startTime}–{l.endTime}
            {l.state === 'unmarked' && (
              <span className="block text-[13px] font-normal">{d.unmarked}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface LessonCalendarProps {
  lessons: readonly GroupLessonDay[];
  open: OpenLesson;
  onPick: (l: GroupLessonDay) => void;
  onClose: () => void;
}

/** Guruhning dars kunlari oyma-oy (T-566): bekor qilingan va kelajakdagi dars tanlanmaydi. */
export function LessonCalendar({ lessons, open, onPick, onClose }: LessonCalendarProps) {
  const [month, setMonth] = useState(open.date.slice(0, 7));
  const [day, setDay] = useState(open.date);
  const days = useMemo(() => calendarDays(lessons), [lessons]);
  const first = lessons[0]?.date.slice(0, 7) ?? month;
  const last = lessons.at(-1)?.date.slice(0, 7) ?? month;
  const ofDay = lessons.filter((l) => l.date === day);
  const step = (n: -1 | 1) => () => setMonth(shiftPeriod(month, n));
  const select = (date: string) => {
    const own = lessons.filter((l) => l.date === date);
    if (own.length === 1 && own[0]) onPick(own[0]);
    else setDay(date);
  };
  return (
    <BottomSheet label={d.calendar} top onClose={onClose}>
      <DateBar
        plain
        title={capitalize(formatPeriod(month).replace(',', ''))}
        prevLabel={d.prevMonth}
        nextLabel={d.nextMonth}
        onPrev={month > first ? step(-1) : undefined}
        onNext={month < last ? step(1) : undefined}
      />
      <MonthPicker month={month} days={days} selected={day} onSelect={select} />
      {ofDay.length > 1 && day.startsWith(month) && (
        <Times date={day} lessons={ofDay} open={open.id} onPick={onPick} />
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[13.5px] text-text-muted">
        <Legend tone="bg-primary/25" text={d.held} />
        <Legend tone="bg-danger/35" text={d.unmarked} />
      </p>
    </BottomSheet>
  );
}
