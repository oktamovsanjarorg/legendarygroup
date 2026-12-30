import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  /** «Dekabr»; joriy yildan boshqasi — yili bilan. */
  label: string;
  prevLabel: string;
  nextLabel: string;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  onStep: (step: -1 | 1) => void;
}

const ARROW =
  'grid size-11 shrink-0 place-items-center rounded-xl text-link hover:bg-surface active:bg-surface disabled:bg-transparent disabled:text-text-muted/40';

/** Ixcham oy almashtirgich: sahifa sarlavhasi yonida («‹ Dekabr ›»). */
export function MonthSwitch(p: Props) {
  return (
    <div className="flex shrink-0 items-center rounded-2xl bg-bg">
      <button
        type="button"
        aria-label={p.prevLabel}
        disabled={p.prevDisabled}
        className={ARROW}
        onClick={() => p.onStep(-1)}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <span aria-live="polite" className="text-[15px] font-semibold whitespace-nowrap text-text">
        {p.label}
      </span>
      <button
        type="button"
        aria-label={p.nextLabel}
        disabled={p.nextDisabled}
        className={ARROW}
        onClick={() => p.onStep(1)}
      >
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
