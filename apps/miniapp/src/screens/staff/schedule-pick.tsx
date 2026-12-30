import type { SlotInput } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Section, Switch, ToneIcon } from '@lg/ui-tg';
import { Clock } from 'lucide-react';
import { useState } from 'react';
import { TimeCards } from './pick-kit.js';

const c = t.staffGroups;

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const plusMinutes = (hhmm: string, n: number) => {
  const m = Math.min(minutes(hhmm) + n, 23 * 60 + 59);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const validRange = (start: string, end: string) =>
  start !== '' && end !== '' && minutes(end) - minutes(start) >= 15;

export const slotsReady = (slots: readonly SlotInput[]): boolean =>
  slots.every((s) => validRange(s.startTime, s.endTime));

/** Kunlar boʻyicha vaqt har xil (yoki bir kunda ikki dars). */
const mixed = (slots: readonly SlotInput[]) =>
  new Set(slots.map((s) => `${s.startTime}-${s.endTime}`)).size > 1 ||
  new Set(slots.map((s) => s.weekday)).size < slots.length;

const order = (a: SlotInput, b: SlotInput) =>
  a.weekday - b.weekday || a.startTime.localeCompare(b.startTime);

function Weekdays(p: { value: ReadonlySet<number>; onToggle: (d: number) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={c.whichDays}>
      {t.schedule.weekdays.map((label, i) => {
        const on = p.value.has(i + 1);
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            onClick={() => p.onToggle(i + 1)}
            className={`min-h-12 rounded-[14px] text-[15px] font-semibold ${on ? 'bg-primary text-primary-text' : 'bg-bg text-text desk:border desk:border-border'}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

type Time = { startTime: string; endTime: string };

interface Props {
  slots: readonly SlotInput[];
  /** Kurs dars davomiyligi — tugash vaqti oʻzi qoʻyiladi. */
  durationMin: number;
  onChange: (slots: SlotInput[]) => void;
}

function Times(p: Time & { duration: number; onChange: (v: Time) => void }) {
  return (
    <TimeCards
      start={p.startTime}
      end={p.endTime}
      error={p.startTime && p.endTime && !validRange(p.startTime, p.endTime) ? c.badTime : null}
      onStart={(v) =>
        p.onChange({ startTime: v, endTime: v ? plusMinutes(v, p.duration) : p.endTime })
      }
      onEnd={(v) => p.onChange({ startTime: p.startTime, endTime: v })}
    />
  );
}

/** Har kuni boshqa vaqt: har darsning oʻz qatori. */
function PerDay(p: Props) {
  return p.slots.map((s, i) => (
    <section key={i} className="flex flex-col gap-1.5">
      <h3 className="px-1 text-[15px] font-semibold text-text-muted">
        {t.staffCalendar.weekdaysLong[s.weekday - 1]}
      </h3>
      <Times
        startTime={s.startTime}
        endTime={s.endTime}
        duration={p.durationMin}
        onChange={(v) => p.onChange(p.slots.map((x, j) => (j === i ? { ...x, ...v } : x)))}
      />
    </section>
  ));
}

/** Haftalik jadval: kunlar tugmachada, vaqt bitta yoki kun boʻyicha. */
export function SchedulePick(p: Props) {
  const [perDay, setPerDay] = useState(() => mixed(p.slots));
  const [time, setTime] = useState<Time>(() => ({
    startTime: p.slots[0]?.startTime ?? '',
    endTime: p.slots[0]?.endTime ?? '',
  }));
  const days = new Set(p.slots.map((s) => s.weekday));
  const uniform = (list: Iterable<number>, v: Time) =>
    [...list].map((weekday) => ({ weekday, ...v })).sort(order);
  const toggle = (d: number) => {
    if (days.has(d)) return p.onChange(p.slots.filter((s) => s.weekday !== d));
    p.onChange([...p.slots, { weekday: d, ...time }].sort(order));
  };
  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-[15px] font-semibold text-text-muted">{c.whichDays}</h2>
        <Weekdays value={days} onToggle={toggle} />
      </section>
      {perDay ? (
        <PerDay {...p} />
      ) : (
        <Times
          {...time}
          duration={p.durationMin}
          onChange={(v) => {
            setTime(v);
            p.onChange(uniform(days, v));
          }}
        />
      )}
      <Section>
        <li className="flex min-h-14 items-center gap-3 px-3.5 py-1">
          <ToneIcon icon={Clock} tone="slate" />
          <span className="min-w-0 flex-1 text-base font-semibold text-text">{c.perDay}</span>
          <Switch
            label={c.perDay}
            on={perDay}
            onChange={(on) => {
              setPerDay(on);
              if (on) return;
              const first = p.slots[0];
              const v = first ? { startTime: first.startTime, endTime: first.endTime } : time;
              setTime(v);
              p.onChange(uniform(days, v));
            }}
          />
        </li>
      </Section>
    </>
  );
}
