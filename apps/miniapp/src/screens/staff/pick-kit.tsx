import { capitalize, formatPeriod, miniappMessages as t } from '@lg/i18n';
import { DateBar, MonthPicker, type PickDay, PillChoice, Section, SectionTitle } from '@lg/ui-tg';
import { RowField } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import { shiftPeriod } from '../../data/staff-finance.js';
import { dayLabel } from './calendar-week.js';

/** Shakllarda tanlash: oy kalendari, vaqt, tugmachalar va doirali qatorlar. */

const c = t.staffCalendar;

/** Oyning `min` dan boshlab hamma kuni. */
function openDays(month: string, min: string): Map<string, PickDay> {
  const [y = 0, m = 0] = month.split('-').map(Number);
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days = new Map<string, PickDay>();
  for (let i = 1; i <= total; i += 1) {
    const date = `${month}-${String(i).padStart(2, '0')}`;
    if (date >= min) days.set(date, { tone: 'plain', label: dayLabel(date) });
  }
  return days;
}

/** Sana sahifaning oʻzidagi kalendardan tanlanadi; `min` dan oldingi kun bosilmaydi. */
export function DayCard(p: { value: string; min: string; onChange: (date: string) => void }) {
  const [month, setMonth] = useState(p.value.slice(0, 7));
  const step = (n: -1 | 1) => () => setMonth(shiftPeriod(month, n));
  return (
    // Kompyuterda kalendar choʻzilmaydi.
    <div className="desk:max-w-md">
      <Section>
        <li className="flex flex-col gap-2 p-2.5">
          <DateBar
            plain
            title={capitalize(formatPeriod(month).replace(',', ''))}
            prevLabel={c.prevMonth}
            nextLabel={c.nextMonth}
            onPrev={month > p.min.slice(0, 7) ? step(-1) : undefined}
            onNext={step(1)}
          />
          <MonthPicker
            month={month}
            days={openDays(month, p.min)}
            selected={p.value}
            onSelect={p.onChange}
          />
        </li>
      </Section>
    </div>
  );
}

/** Boshlanishi va tugashi — yonma-yon ikki karta. */
export function TimeCards(p: {
  start: string;
  end: string;
  error?: string | null | undefined;
  onStart: (v: string) => void;
  onEnd: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Section>
        <RowField
          label={c.start}
          type="time"
          value={p.start}
          onChange={(e) => p.onStart(e.target.value)}
        />
      </Section>
      <Section>
        <RowField
          label={c.end}
          type="time"
          value={p.end}
          error={p.error ?? null}
          onChange={(e) => p.onEnd(e.target.value)}
        />
      </Section>
    </div>
  );
}

/** Sarlavha va bittasi tanlanadigan tugmachalar (uzun tik roʻyxat oʻrniga). */
export function PillSection<T extends string>(p: {
  title: string;
  value: T | null;
  options: readonly { value: T; label: string }[];
  note?: ReactNode;
  onChange: (v: T) => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>{p.title}</SectionTitle>
      <PillChoice
        label={p.title}
        value={p.value}
        options={p.options}
        // Qayta bosish tanlovni bekor qilmaydi: bittasi doim tanlangan.
        onChange={(v) => v !== null && p.onChange(v)}
      />
      {p.note && <p className="px-1 text-sm text-text-muted">{p.note}</p>}
    </section>
  );
}

export interface RadioOption<T extends string> {
  value: T;
  title: string;
  hint?: string | undefined;
  before?: ReactNode;
}

const Dot = ({ on }: { on: boolean }) => (
  <span
    aria-hidden
    className={`size-6 shrink-0 rounded-full ${on ? 'border-[7px] border-primary' : 'border-2 border-text-muted/50'}`}
  />
);

/** Belgi yoki avatarli roʻyxatdan bittasi. */
export function RadioRows<T extends string>(p: {
  title?: string | undefined;
  label: string;
  value: T | null;
  options: readonly RadioOption<T>[];
  footer?: ReactNode;
  onChange: (v: T) => void;
}) {
  return (
    <Section title={p.title} footer={p.footer}>
      {p.options.map((o) => (
        <li key={o.value}>
          <button
            type="button"
            role="radio"
            aria-checked={o.value === p.value}
            onClick={() => p.onChange(o.value)}
            className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-surface active:bg-surface"
          >
            {o.before}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base leading-snug font-semibold break-words text-text">
                {o.title}
              </span>
              {o.hint && <span className="text-sm text-text-muted">{o.hint}</span>}
            </span>
            <Dot on={o.value === p.value} />
          </button>
        </li>
      ))}
    </Section>
  );
}
