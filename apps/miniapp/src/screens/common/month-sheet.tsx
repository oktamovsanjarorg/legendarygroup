import { capitalize, formatPeriod, miniappMessages as t } from '@lg/i18n';
import { BottomSheet, DateBar, MonthPicker, type PickDay } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import { shiftPeriod } from '../../data/staff-finance.js';

const d = t.lessonDays;

const Legend = ({ tone, text }: { tone: string; text: string }) => (
  <span className="flex items-center gap-1.5">
    <span aria-hidden className={`size-3.5 rounded-full ${tone}`} />
    {text}
  </span>
);

export interface MonthSheetProps {
  label: string;
  /** `YYYY-MM`; `first`…`last` oraligʻida varaqlanadi (`first` yoʻq — orqaga chegarasiz). */
  month: string;
  first?: string;
  last: string;
  onMonth: (month: string) => void;
  days: ReadonlyMap<string, PickDay>;
  selected: string;
  onSelect: (date: string) => void;
  /** Rang izohi: koʻk kunlar nimaligi. */
  held: string;
  onClose: () => void;
  children?: ReactNode;
}

/** Oy kalendari oynasi: belgilangan kunlar bosiladi, davomati olinmagani qizil (T-566, T-567). */
export function MonthSheet(p: MonthSheetProps) {
  const step = (n: -1 | 1) => () => p.onMonth(shiftPeriod(p.month, n));
  return (
    <BottomSheet label={p.label} top onClose={p.onClose}>
      <DateBar
        plain
        title={capitalize(formatPeriod(p.month).replace(',', ''))}
        prevLabel={d.prevMonth}
        nextLabel={d.nextMonth}
        onPrev={!p.first || p.month > p.first ? step(-1) : undefined}
        onNext={p.month < p.last ? step(1) : undefined}
      />
      <MonthPicker month={p.month} days={p.days} selected={p.selected} onSelect={p.onSelect} />
      {p.children}
      <p className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[13.5px] text-text-muted">
        <Legend tone="bg-primary/25" text={p.held} />
        <Legend tone="bg-danger/35" text={d.unmarked} />
      </p>
    </BottomSheet>
  );
}
