import { ChevronLeft, ChevronRight } from 'lucide-react';

const STEP =
  'grid size-[46px] desk:size-11 shrink-0 place-items-center rounded-[14px] bg-primary/10 text-link active:bg-primary/20 disabled:opacity-35';

export interface DateBarProps {
  /** «Seshanba, 29-dekabr». */
  title: string;
  /** «oxirgi dars», «3 kun oldin». */
  note?: string;
  prevLabel: string;
  nextLabel: string;
  /** Yoʻq — shu tomonda boshqa kun yoʻq: tugma soʻniq. */
  onPrev?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  /** Sana bosilganda (kalendar); yoʻq boʻlsa — oddiy yozuv. */
  onOpen?: (() => void) | undefined;
  openLabel?: string;
  /** Oyna ichida: kartasiz. */
  plain?: boolean;
}

/** Sana qatori: ‹ kun yoki oy nomi ›. */
export function DateBar(p: DateBarProps) {
  const text = (
    <>
      <span className="block text-[clamp(15px,4.6vw,17.5px)] leading-snug font-bold text-balance first-letter:uppercase">
        {p.title}
      </span>
      {p.note && (
        <span className="block text-[13.5px] leading-snug text-text-muted tabular-nums">
          {p.note}
        </span>
      )}
    </>
  );
  const middle = 'flex min-h-[46px] min-w-0 flex-1 flex-col justify-center text-center text-text';
  return (
    <div
      className={`flex items-center gap-2 ${p.plain ? '' : 'rounded-[18px] bg-bg p-[7px] desk:w-[22rem] desk:max-w-full desk:border desk:border-border desk:p-1'}`}
    >
      <button
        type="button"
        aria-label={p.prevLabel}
        className={STEP}
        disabled={!p.onPrev}
        onClick={p.onPrev}
      >
        <ChevronLeft className="size-6" strokeWidth={2.4} aria-hidden />
      </button>
      {p.onOpen ? (
        <button
          type="button"
          aria-label={[p.title, p.note, p.openLabel].filter(Boolean).join(', ')}
          aria-haspopup="dialog"
          className={`${middle} rounded-[14px] active:bg-surface`}
          onClick={p.onOpen}
        >
          {text}
        </button>
      ) : (
        <div className={middle} aria-live="polite">
          {text}
        </div>
      )}
      <button
        type="button"
        aria-label={p.nextLabel}
        className={STEP}
        disabled={!p.onNext}
        onClick={p.onNext}
      >
        <ChevronRight className="size-6" strokeWidth={2.4} aria-hidden />
      </button>
    </div>
  );
}
