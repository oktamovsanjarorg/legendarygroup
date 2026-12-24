import { capitalize, formatMoney, formatYmd, miniappMessages as t, monthName } from '@lg/i18n';
import { InlineButton } from '@lg/ui-tg';
import { useState } from 'react';

const p = t.payMonths;

/** Oy tugmasi (T-529, BR-40) — summalar serverdan, UI pul hisoblamaydi. */
export interface PayMonth {
  period: string;
  from: string;
  until: string;
  /** Hisobi yozilgan qarz oy; aks holda oldindan to'lash. */
  billed: boolean;
  /** Shu oyning o'ziga qolgan summa. */
  left: bigint;
  /** Shu oygacha hammasini yopadigan summa (BR-12). */
  toClose: bigint;
}

export const rangeText = (r: { from: string; until: string }) =>
  p.range.replace('{from}', formatYmd(r.from)).replace('{until}', formatYmd(r.until));

/** `dekabr`; ro'yxatda shu nomli boshqa yil ham bo'lsa — `dekabr 2027`; oy boshidan emas — sanalar. */
function nameOf(m: PayMonth, all: readonly PayMonth[]): string {
  if (!m.billed && !m.from.endsWith('-01')) return rangeText(m);
  const name = monthName(m.period);
  const twice = all.some((x) => x !== m && monthName(x.period) === name);
  return twice ? `${name} ${m.period.slice(0, 4)}` : name;
}

type Reach = 'full' | 'partial' | 'none';
function reachOf(m: PayMonth, amount: bigint | null): Reach {
  if (amount === null) return 'none';
  if (amount >= m.toClose) return 'full';
  return amount > m.toClose - m.left ? 'partial' : 'none';
}

const TONE: Record<Reach, string> = {
  full: 'border-primary/40 bg-primary/10 text-primary',
  partial: 'border-warning bg-warning-bg text-warning',
  none: 'border-border bg-bg text-text',
};
const PRESSED = { full: true, partial: 'mixed', none: false } as const;

function MonthButton(props: { name: string; m: PayMonth; reach: Reach; onPick: () => void }) {
  const { name, m, reach } = props;
  return (
    <button
      type="button"
      aria-pressed={PRESSED[reach]}
      onClick={props.onPick}
      className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-xl border px-1 py-1.5 transition-colors ${TONE[reach]}`}
    >
      <span className="text-sm font-semibold">{capitalize(name)}</span>
      <span className="text-xs tabular-nums opacity-80">
        {reach === 'partial' ? p.partial : formatMoney(m.left, { withCurrency: false })}
      </span>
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
  const wanted = Math.max(months.filter((m) => m.billed).length + 2, reached);
  return Math.ceil(wanted / 3) * 3;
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
    <section className="flex flex-col gap-1.5">
      <h2 className="px-4 text-sm uppercase tracking-wide text-text-muted">{p.title}</h2>
      <div className="grid grid-cols-3 gap-2">
        {months.slice(0, count).map((m) => (
          <MonthButton
            key={m.from}
            m={m}
            name={nameOf(m, months)}
            reach={reachOf(m, amount)}
            onPick={() => pick(m)}
          />
        ))}
      </div>
      {count < months.length && <InlineButton onClick={() => setAll(true)}>{p.more}</InlineButton>}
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
