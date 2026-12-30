import type { FirstMonthQuote } from '@lg/contracts';
import { capitalize, formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import { SectionTitle, TileChoice } from '@lg/ui-tg';
import { useEffect, useRef } from 'react';
import type { FirstMonth } from '../../data/first-month.js';

const c = t.firstMonth;

function nextMonth(period: string): string {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

const sum = (amount: string) => formatMoney(BigInt(amount), { withCurrency: false });

/**
 * T-532 (BR-3): joriy oy oʻrtasida kelgan — shu oy uchun qolgan darslargami yoki toʻliqmi.
 * Qachon soʻralishini server aytadi (`askFullMonth`).
 */
export function FirstMonthChoice(p: Omit<FirstMonth, 'quote'> & { quote: FirstMonthQuote }) {
  const { quote: q, full, onFull } = p;
  const ref = useRef<HTMLElement>(null);
  // Guruhlar koʻp boʻlsa savol ekrandan pastda qoladi — koʻrinmay soʻralmasin.
  // Jingalak qavs: scrollIntoView Promise qaytarsa React uni tozalovchi deb chaqirib yiqiladi.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  const title = c.title.replace('{month}', capitalize(monthName(q.period)));
  return (
    <section ref={ref} className="flex scroll-mb-28 flex-col gap-2">
      <SectionTitle>{title}</SectionTitle>
      <TileChoice
        label={title}
        value={full ? 'full' : 'rest'}
        options={[
          {
            value: 'rest',
            title: sum(q.amount),
            hint: q.lessonsLeft > 0 ? c.rest.replace('{n}', String(q.lessonsLeft)) : c.restNone,
          },
          { value: 'full', title: sum(q.monthlyPrice), hint: c.full },
        ]}
        onChange={(v) => onFull(v === 'full')}
      />
      <p className="px-1 text-sm text-text-muted">
        {c.next
          .replace('{month}', capitalize(monthName(nextMonth(q.period))))
          .replace('{sum}', formatMoney(BigInt(q.monthlyPrice)))}
      </p>
    </section>
  );
}
