import { useSyncExternalStore } from 'react';
import { useClock } from './deps.js';
import { type Span, spanRange } from './results.js';
import { shiftPeriod } from './staff-finance.js';

/**
 * «Natijalar» davri barcha ekranda bitta (T-238): umumiyda tanlangan kun guruh jurnali va
 * o'quvchi hisobotida ham qoladi. Sessiya davomida xotirada; `null` — bugun / joriy oy.
 */
interface State {
  span: Span;
  period: string | null;
  day: string | null;
}
const INITIAL: State = { span: 1, period: null, day: null };
let state = INITIAL;
const listeners = new Set<() => void>();

function set(next: Partial<State>): void {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

/** Bosh sahifa bloki «shu oy»ni ko'rsatadi — undan kirilganda davr ham joriy oy. */
export const resetResultsPeriod = (): void => set(INITIAL);

export function useResultsPeriod() {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
  const today = useClock().today();
  const current = today.slice(0, 7);
  const period = s.period ?? current;
  const day = s.day ?? today;
  return {
    range: s.span === 0 ? { from: day, to: day } : spanRange(period, s.span),
    props: {
      period,
      current,
      span: s.span,
      day,
      today,
      onSpan: (span: Span) => set({ span }),
      onDay: (ymd: string) => set({ day: ymd }),
      onStep: (n: -1 | 1) => set({ period: shiftPeriod(period, n) }),
    },
  };
}
