import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

interface Props {
  /** Tanlangan kun `YYYY-MM-DD` (toʻla doira). */
  value: string;
  /** Hozir yozilgan kun — halqa bilan belgilanadi. */
  mark?: string | undefined;
  min: string;
  max: string;
  onChange: (ymd: string) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** Kalendar kuni — faqat yil-oy-kun, vaqt zonasiz (UTC da hisoblanadi). */
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

function shift(period: string, step: number): string {
  const d = utc(Number(period.slice(0, 4)), Number(period.slice(5, 7)) - 1 + step, 1);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** Oy kataklari: boshidagi boʻsh joylar (Du — birinchi) va kunlar. */
function cellsOf(period: string): (string | null)[] {
  const y = Number(period.slice(0, 4));
  const m = Number(period.slice(5, 7)) - 1;
  const lead = (utc(y, m, 1).getUTCDay() + 6) % 7;
  const days = utc(y, m + 1, 0).getUTCDate();
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => `${period}-${pad(i + 1)}`),
  ];
}

const ARROW =
  'grid size-11 place-items-center rounded-xl text-text hover:bg-surface active:bg-surface disabled:bg-transparent disabled:text-text-muted/40';

function dayClass(on: boolean, marked: boolean): string {
  if (on) return 'bg-primary font-semibold text-primary-text';
  return marked
    ? 'text-text ring-2 ring-text-muted/60 ring-inset'
    : 'text-text hover:bg-surface active:bg-surface';
}

function Day(p: { ymd: string; on: boolean; marked: boolean; off: boolean; onPick: () => void }) {
  const day = Number(p.ymd.slice(8));
  return (
    <button
      type="button"
      aria-label={`${day}-${monthName(p.ymd)}`}
      aria-pressed={p.on}
      disabled={p.off}
      onClick={p.onPick}
      className="grid min-h-11 place-items-center disabled:text-text-muted/50"
    >
      <span
        className={`grid size-10 place-items-center rounded-full text-[15px] tabular-nums ${
          p.off ? '' : dayClass(p.on, p.marked)
        }`}
      >
        {day}
      </span>
    </button>
  );
}

/** Kun tanlash: oynaning oʻzida, tizim kalendarisiz — hisob ostida darrov koʻrinadi. */
export function DatePicker({ value, mark, min, max, onChange }: Props) {
  const [period, setPeriod] = useState(value.slice(0, 7));
  const title = `${capitalize(monthName(period))} ${period.slice(0, 4)}`;
  return (
    <div className="rounded-[18px] bg-bg px-2 pt-1 pb-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={t.staffKit.prevMonth}
          disabled={period <= min.slice(0, 7)}
          className={ARROW}
          onClick={() => setPeriod(shift(period, -1))}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span aria-live="polite" className="text-base font-semibold text-text">
          {title}
        </span>
        <button
          type="button"
          aria-label={t.staffKit.nextMonth}
          disabled={period >= max.slice(0, 7)}
          className={ARROW}
          onClick={() => setPeriod(shift(period, 1))}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {t.schedule.weekdays.map((w) => (
          <span key={w} aria-hidden className="pb-1 text-[13px] text-text-muted">
            {w}
          </span>
        ))}
        {cellsOf(period).map((ymd, i) =>
          ymd === null ? (
            <span key={i} />
          ) : (
            <Day
              key={ymd}
              ymd={ymd}
              on={ymd === value}
              marked={ymd === mark}
              off={ymd < min || ymd > max}
              onPick={() => onChange(ymd)}
            />
          ),
        )}
      </div>
    </div>
  );
}
