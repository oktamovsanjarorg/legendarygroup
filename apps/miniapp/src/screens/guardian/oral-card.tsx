import type { OralResultItem } from '@lg/contracts';
import { formatDate, miniappMessages as t } from '@lg/i18n';
import { StatusChip } from '@lg/ui-tg';
import { atTashkent } from '../../data/time.js';

const day = (d: string) => formatDate(atTashkent(d, '12:00'), { withYear: false });
const SHOWN = 5;

/**
 * T-319 Savol-javob (oʻquvchi va ota-ona natijalarida): «7/9 oʻtdi», oxirgi 5 ta mavzu va izoh.
 * Natija boʻlmasa — karta koʻrinmaydi (testlar kartasi bilan bir xil).
 */
export function OralCard({ items }: { items?: readonly OralResultItem[] }) {
  if (!items || items.length === 0) return null;
  const passed = items.filter((x) => x.passed).length;
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-bg p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-text-muted">
        {t.oral.resultsTitle}
      </h2>
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-2xl font-bold text-text">
          {t.oral.count.replace('{p}', String(passed)).replace('{n}', String(items.length))}
        </span>
        <span className="text-2xl font-bold tabular-nums text-text">
          {Math.round((passed / items.length) * 100)}%
        </span>
      </p>
      <ul className="flex flex-col">
        {items.slice(0, SHOWN).map((x) => (
          <li key={x.id} className="flex flex-col gap-1 border-b border-border py-2 last:border-0">
            <span className="flex items-baseline justify-between gap-3">
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-lg text-text">{x.topic}</span>
                <span className="text-sm text-text-muted">{day(x.date)}</span>
              </span>
              <StatusChip tone={x.passed ? 'success' : 'danger'}>
                {x.passed ? `✅ ${t.oral.passed}` : `❌ ${t.oral.failed}`}
              </StatusChip>
            </span>
            {x.note && <span className="text-sm text-text-muted">{x.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
