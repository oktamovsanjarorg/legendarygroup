import { CheckCircle2, ChevronRight, CircleDashed } from 'lucide-react';
import type { PaidRow } from '../../data/paid-months.js';

const TONE = {
  success: { box: 'bg-success-bg', icon: 'text-success', Icon: CheckCircle2 },
  warning: { box: 'bg-warning-bg', icon: 'text-warning', Icon: CircleDashed },
} as const;

/** «Dekabr toʻlangan · 31.12.2026 gacha» (T-529); cheki boʻlsa — bosilganda ochiladi. */
export function PaidMonthsRow({ row, onOpen }: { row: PaidRow; onOpen?: () => void }) {
  const { box, icon, Icon } = TONE[row.tone];
  const cls = `flex min-h-14 w-full items-center gap-3 rounded-2xl p-4 text-left ${box}`;
  const body = (
    <>
      <Icon className={`size-6 shrink-0 ${icon}`} aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-lg font-semibold text-text">{row.title}</span>
        <span className="text-sm text-text-muted">{row.hint}</span>
      </span>
      {onOpen && <ChevronRight className="size-5 shrink-0 text-text-muted" aria-hidden />}
    </>
  );
  return onOpen ? (
    <button type="button" onClick={onOpen} className={cls}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}
