import { capitalize, formatMoney, formatYmd, miniappMessages as t, monthName } from '@lg/i18n';
import { Ellipsis } from 'lucide-react';
import { useState } from 'react';
import type { PayMonth } from '../../data/staff-pay.js';

const p = t.payMonths;

export const rangeText = (r: { from: string; until: string }) =>
  p.range.replace('{from}', formatYmd(r.from)).replace('{until}', formatYmd(r.until));

/** `dekabr`; ro'yxatda oldinroq shu nomli oy bo'lsa — `dekabr 2027`. */
function nameOf(m: PayMonth, all: readonly PayMonth[]): string {
  const name = monthName(m.period);
  const again = all.some((x) => x.period < m.period && monthName(x.period) === name);
  return again ? `${name} ${m.period.slice(0, 4)}` : name;
}

type Reach = 'full' | 'partial' | 'none';
function reachOf(m: PayMonth, amount: bigint | null): Reach {
  if (amount === null) return 'none';
  if (amount >= m.toClose) return 'full';
  return amount > m.toClose - m.left ? 'partial' : 'none';
}

const PILL =
  'min-h-11 rounded-full px-3.5 text-[15px] desk:px-3 whitespace-nowrap transition-colors hover:opacity-90 active:opacity-80';
const TONE: Record<Reach, string> = {
  full: 'bg-primary font-semibold text-primary-text',
  partial: 'bg-warning-bg font-semibold text-warning',
  none: 'bg-bg text-text hover:bg-surface-alt',
};
const PRESSED = { full: true, partial: 'mixed', none: false } as const;

/** Qarz oy — «Dekabr», oldindan toʻlanadigani — «+ Yanvar». */
function MonthButton(props: { name: string; m: PayMonth; reach: Reach; onPick: () => void }) {
  const { m, reach } = props;
  const name = capitalize(props.name);
  const text = m.billed || reach !== 'none' ? name : p.ahead.replace('{month}', name);
  return (
    <button
      type="button"
      aria-pressed={PRESSED[reach]}
      onClick={props.onPick}
      className={`${PILL} ${TONE[reach]}`}
    >
      {reach === 'partial' ? p.partial.replace('{month}', name) : text}
    </button>
  );
}

/** Tanlangan oy va summa mos emasmi yoki avval eski qarz yopiladimi. */
function noticeOf(target: PayMonth, amount: bigint | null, all: readonly PayMonth[]) {
  const older = all.slice(0, all.indexOf(target)).filter((m) => m.billed);
  const name = nameOf(target, all);
  const first = older.map((m) => nameOf(m, all)).join(p.and);
  const fits = amount === target.toClose;
  if (fits) return first ? p.order.replace('{first}', first).replace('{target}', name) : null;
  const need = (amount !== null && amount > target.toClose ? p.over : p.short)
    .replace('{target}', capitalize(name))
    .replace('{amount}', formatMoney(target.toClose));
  return first ? `${p.first.replace('{first}', first)} ${need}` : need;
}

/** Ko'rsatiladigan oylar: qarz oylar va yana ikkitasi; summa uzoqroqqa yetsa — o'sha oygacha. */
function visibleCount(months: readonly PayMonth[], amount: bigint | null): number {
  const reached = months.filter((m) => reachOf(m, amount) !== 'none').length;
  return Math.max(months.filter((m) => m.billed).length + 2, reached);
}

export interface PayMonthsProps {
  months: readonly PayMonth[];
  amount: bigint | null;
  /** Summa qo'lda yozilgan: oy bosilganda jimgina almashtirilmaydi (kassadagi pul bilan farq). */
  typed: boolean;
  /** Tanlangan oy (`from`). */
  target: string | null;
  onTarget: (from: string) => void;
  /** Oy tanlangani uchun qo'yilgan summa. */
  onFill: (amount: bigint) => void;
}

/** Summa yetadigan oylar (toʻliq yoki qisman), eskisidan: «noyabr va dekabr uchun». */
export const reachedPeriods = (months: readonly PayMonth[], amount: bigint | null): string[] =>
  months.filter((m) => reachOf(m, amount) !== 'none').map((m) => m.period);

/**
 * «Qaysi oy uchun» (T-529): ikki sana terish o'rniga oy tugmalari. Tugma shu oygacha hammasini
 * yopadigan summani qo'yadi; belgilangan oylar — pul haqiqatda yopadiganlari (BR-12), chekda ham shu.
 */
export function PayMonths(props: PayMonthsProps) {
  const { months, amount } = props;
  const [all, setAll] = useState(false);
  if (months.length === 0) return null;
  const count = all ? months.length : visibleCount(months, amount);
  const target = months.find((m) => m.from === props.target);
  const notice = target ? noticeOf(target, amount, months) : null;
  const pick = (m: PayMonth) => {
    props.onTarget(m.from);
    if (!props.typed || amount === null) props.onFill(m.toClose);
  };
  return (
    <section aria-label={p.title} className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {months.slice(0, count).map((m) => (
          <MonthButton
            key={m.from}
            m={m}
            name={nameOf(m, months)}
            reach={reachOf(m, amount)}
            onPick={() => pick(m)}
          />
        ))}
        {count < months.length && (
          <button
            type="button"
            aria-label={p.more}
            onClick={() => setAll(true)}
            className={`${PILL} grid place-items-center text-link`}
          >
            <Ellipsis className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {target && notice && (
        <div role="status" className="rounded-xl bg-warning-bg px-4 py-3 text-sm text-text">
          <p>{notice}</p>
          {amount !== target.toClose && (
            <button
              type="button"
              onClick={() => props.onFill(target.toClose)}
              className="mt-1 min-h-11 text-left text-base font-semibold text-link"
            >
              {p.setAmount.replace('{amount}', formatMoney(target.toClose))}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
