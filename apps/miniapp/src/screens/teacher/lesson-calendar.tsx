import type { GroupLessonDay } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useMemo, useState } from 'react';
import { MonthSheet } from '../common/month-sheet.js';
import { dayLabel } from '../staff/calendar-week.js';
import { calendarDays, type OpenLesson } from './lesson-days.js';

const d = t.lessonDays;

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
  const select = (date: string) => {
    const own = lessons.filter((l) => l.date === date);
    if (own.length === 1 && own[0]) onPick(own[0]);
    else setDay(date);
  };
  return (
    <MonthSheet
      label={d.calendar}
      month={month}
      first={first}
      last={last}
      onMonth={setMonth}
      days={days}
      selected={day}
      onSelect={select}
      held={d.held}
      onClose={onClose}
    >
      {ofDay.length > 1 && day.startsWith(month) && (
        <Times date={day} lessons={ofDay} open={open.id} onPick={onPick} />
      )}
    </MonthSheet>
  );
}
