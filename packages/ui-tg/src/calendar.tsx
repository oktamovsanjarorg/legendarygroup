import { miniappMessages as t } from '@lg/i18n';
import type { AttendanceMark } from './attendance-row.js';
import { MarkDot, markLabel } from './mark-dot.js';

export interface StripDay {
  /** `YYYY-MM-DD` (Toshkent). */
  date: string;
  day: number;
  /** Shu kuni dars bor (nuqta). */
  busy?: boolean;
  /** Darslar soni: 2 va undan ko'p bo'lsa — shuncha nuqta (eng ko'pi 3). */
  count?: number;
}

interface StripProps {
  days: readonly StripDay[];
  selected: string;
  /** Bugungi kun — tanlanmagan bo'lsa ham ajralib turadi. */
  today?: string;
  onSelect: (date: string) => void;
}

const dots = (d: StripDay) => Math.min(3, d.count ?? (d.busy ? 1 : 0));

const cellClass = (on: boolean, now: boolean) =>
  on
    ? 'bg-primary text-primary-text'
    : now
      ? 'bg-primary/10 text-link'
      : 'text-text hover:bg-surface-alt active:bg-surface-alt';

/** Hafta qatori (MT-09): Du…Ya, tanlangan kun, bugun, darsli kunlarda nuqta(lar). */
export function DayStrip({ days, selected, today, onSelect }: StripProps) {
  return (
    <div className="-mx-1.5 grid grid-cols-7 desk:mx-0 desk:w-full desk:max-w-[28rem]">
      {days.map((d, i) => {
        const on = d.date === selected;
        const now = d.date === today;
        return (
          <button
            key={d.date}
            type="button"
            aria-pressed={on}
            aria-current={now ? 'date' : undefined}
            onClick={() => onSelect(d.date)}
            className={`flex min-h-[62px] w-full max-w-[46px] flex-col items-center justify-center gap-1 justify-self-center rounded-[14px] transition-colors ${cellClass(on, now)}`}
          >
            <span className={`text-[13px] leading-tight ${on ? '' : now ? '' : 'text-text-muted'}`}>
              {t.schedule.weekdays[i]}
            </span>
            <span className="text-[17px] leading-none font-bold tabular-nums">{d.day}</span>
            <span className="flex h-[5px] gap-[3px]" aria-hidden>
              {Array.from({ length: dots(d) }, (_, k) => (
                <span
                  key={k}
                  className={`size-[5px] rounded-full ${on ? 'bg-primary-text' : 'bg-primary'}`}
                />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface MonthProps {
  /** Oyning 1-kuni hafta kuni: 0 = Dushanba. */
  offset: number;
  daysInMonth: number;
  /** Kun → holat (faqat dars bo'lgan kunlar). */
  marks: Readonly<Record<number, AttendanceMark['kind']>>;
}

/** Oylik davomat kalendari (MT-06, MG-02): dars kuni — dumaloq belgi va ostida kuni. */
export function AttendanceCalendar({ offset, daysInMonth, marks }: MonthProps) {
  const cells = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  return (
    <div className="grid grid-cols-7 gap-1 rounded-xl bg-bg p-3 text-center text-sm">
      {t.schedule.weekdays.map((w) => (
        <span key={w} className="pb-1 text-xs text-text-muted">
          {w}
        </span>
      ))}
      {cells.map((day, i) => {
        const kind = day === null ? undefined : marks[day];
        return (
          <span
            key={i}
            aria-label={day !== null && kind ? `${day}: ${markLabel(kind)}` : undefined}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 text-text-muted tabular-nums"
          >
            {kind && <MarkDot kind={kind} size="sm" />}
            <span className={kind ? 'text-xs leading-none' : ''}>{day}</span>
          </span>
        );
      })}
    </div>
  );
}
