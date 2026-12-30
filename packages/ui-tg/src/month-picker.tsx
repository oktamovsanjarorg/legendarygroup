import { miniappMessages as t } from '@lg/i18n';

export interface PickDay {
  /** `alert` — ish qolgan (davomati olinmagan). */
  /** `plain` — kunni erkin tanlash: fonsiz. */
  tone: 'default' | 'alert' | 'plain';
  /** Ekran oʻquvchisi uchun: «22-dekabr, belgilanmagan». */
  label: string;
  /** Shu kunda bir nechta (2 va undan koʻp) — ostida nuqtalar. */
  count?: number;
}

interface Props {
  /** `YYYY-MM`. */
  month: string;
  /** Tanlasa boʻladigan kunlar: `YYYY-MM-DD` → koʻrinishi. Qolgan kunlar bosilmaydi. */
  days: ReadonlyMap<string, PickDay>;
  selected: string | null;
  onSelect: (date: string) => void;
}

const TONE = {
  default: 'bg-primary/10 text-text active:bg-primary/25',
  plain: 'text-text active:bg-primary/25',
  alert: 'bg-danger-bg text-danger active:opacity-70',
  on: 'bg-primary text-primary-text',
} as const;

/** Oyning katakchalari: boshida boʻsh joylar (dushanbadan), keyin kunlar. */
function cells(month: string): (string | null)[] {
  const first = new Date(`${month}-01T12:00:00Z`);
  const [y = 0, m = 0] = month.split('-').map(Number);
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  return [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
  ];
}

function Day(p: { date: string; day: PickDay | undefined; on: boolean; onSelect: () => void }) {
  const n = Number(p.date.slice(8));
  const box =
    'relative mx-auto grid aspect-square w-full max-w-[42px] place-items-center rounded-full text-base tabular-nums';
  if (!p.day) return <span className={`${box} text-text-muted/70`}>{n}</span>;
  return (
    <button
      type="button"
      aria-label={p.day.label}
      aria-pressed={p.on}
      onClick={p.onSelect}
      // Barmoq uchun joy ustunning butun kengligida (320 px da ham ≥ 44 px balandlik).
      className={`${box} font-semibold before:absolute before:-inset-x-0.5 before:-inset-y-1 ${TONE[p.on ? 'on' : p.day.tone]}`}
    >
      {n}
      {(p.day.count ?? 1) > 1 && (
        <span aria-hidden className="absolute bottom-[5px] flex gap-0.5">
          <span className="size-1 rounded-full bg-current" />
          <span className="size-1 rounded-full bg-current" />
        </span>
      )}
    </button>
  );
}

/** Oy kalendari, kun tanlash uchun: faqat berilgan kunlar bosiladi. */
export function MonthPicker({ month, days, selected, onSelect }: Props) {
  return (
    <div className="grid grid-cols-7 gap-x-1 gap-y-1.5 text-center">
      {t.schedule.weekdays.map((w) => (
        <span key={w} className="py-1 text-[13px] text-text-muted">
          {w}
        </span>
      ))}
      {cells(month).map((date, i) =>
        date === null ? (
          <span key={`e${i}`} />
        ) : (
          <Day
            key={date}
            date={date}
            day={days.get(date)}
            on={date === selected}
            onSelect={() => onSelect(date)}
          />
        ),
      )}
    </div>
  );
}
