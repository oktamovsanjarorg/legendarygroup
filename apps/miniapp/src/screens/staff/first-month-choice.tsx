import type { FirstMonthQuote } from '@lg/contracts';
import { capitalize, formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import { Section } from '@lg/ui-tg';
import { useEffect, useRef } from 'react';
import type { FirstMonth } from '../../data/first-month.js';

const c = t.firstMonth;

function nextMonth(period: string): string {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

function Option(p: {
  label: string;
  hint: string;
  amount: string;
  checked: boolean;
  onPick: () => void;
}) {
  const tone = p.checked ? 'text-link' : 'text-text';
  return (
    <button
      type="button"
      role="radio"
      aria-checked={p.checked}
      onClick={p.onPick}
      className="flex min-h-14 w-full items-center gap-3 border-b border-border px-4 py-2.5 text-left transition-colors last:border-0 hover:bg-surface active:bg-surface"
    >
      <span
        aria-hidden
        className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${p.checked ? 'border-primary' : 'border-text-muted'}`}
      >
        {p.checked && <span className="size-2.5 rounded-full bg-primary" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`text-base font-semibold ${tone}`}>{p.label}</span>
        <span className="text-sm text-text-muted">{p.hint}</span>
      </span>
      <span className={`shrink-0 text-base font-semibold tabular-nums ${tone}`}>
        {formatMoney(BigInt(p.amount), { withCurrency: false })}
      </span>
    </button>
  );
}

/**
 * T-532 (BR-3): joriy oy oʻrtasida kelgan — shu oy uchun toʻliqmi yoki qolgan darslargami.
 * Qachon soʻralishini server aytadi (`askFullMonth`).
 */
export function FirstMonthChoice(p: Omit<FirstMonth, 'quote'> & { quote: FirstMonthQuote }) {
  const { quote: q, full, onFull } = p;
  const ref = useRef<HTMLDivElement>(null);
  // Guruhlar roʻyxati uzun boʻlsa savol ekrandan pastda qoladi — koʻrinmay soʻralmasin.
  // Jingalak qavs: scrollIntoView Promise qaytarsa React uni tozalovchi deb chaqirib yiqiladi.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  const title = c.title.replace('{month}', capitalize(monthName(q.period)));
  const next = c.next
    .replace('{month}', capitalize(monthName(nextMonth(q.period))))
    .replace('{sum}', formatMoney(BigInt(q.monthlyPrice)));
  return (
    <div ref={ref} className="scroll-mb-4">
      <Section title={title} footer={next}>
        <li>
          <div role="radiogroup" aria-label={title}>
            <Option
              label={c.full}
              hint={c.fullHint}
              amount={q.monthlyPrice}
              checked={full}
              onPick={() => onFull(true)}
            />
            <Option
              label={c.rest}
              hint={
                q.lessonsLeft > 0 ? c.restHint.replace('{n}', String(q.lessonsLeft)) : c.restNone
              }
              amount={q.amount}
              checked={!full}
              onPick={() => onFull(false)}
            />
          </div>
        </li>
      </Section>
    </div>
  );
}
