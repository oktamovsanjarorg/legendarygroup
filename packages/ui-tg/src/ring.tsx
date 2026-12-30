import { TONE_COLORS } from './icon-tone.js';

export type RingTone = 'default' | 'success' | 'warning' | 'danger';

const COLOR: Record<RingTone, string> = {
  default: TONE_COLORS.slate,
  success: TONE_COLORS.green,
  warning: TONE_COLORS.amber,
  danger: TONE_COLORS.red,
};

const R = 32;
const LENGTH = 2 * Math.PI * R;
const clamp = (n: number) => Math.min(100, Math.max(0, n));

function Arc({ percent, tone }: { percent: number; tone: RingTone }) {
  return (
    <svg viewBox="0 0 72 72" className="absolute inset-0 size-full -rotate-90" aria-hidden>
      <circle cx="36" cy="36" r={R} fill="none" strokeWidth="8" className="stroke-surface-alt" />
      <circle
        cx="36"
        cy="36"
        r={R}
        fill="none"
        strokeWidth="8"
        stroke={COLOR[tone]}
        strokeDasharray={`${(clamp(percent) / 100) * LENGTH} ${LENGTH}`}
      />
    </svg>
  );
}

export interface RingProps {
  /** Ostidagi nomi: «Davomat». */
  label: string;
  /** O'rtadagi yozuv: «89,5%», «12». */
  text: string;
  /** Halqa to'lishi; berilmasa — foiz emas, oddiy son (to'la doira ichida). */
  percent?: number | null;
  tone?: RingTone;
  onClick?: () => void;
  /** Sahifaning yagona soni (test natijasi). */
  big?: boolean;
}

/** Halqa: foiz bir qarashda; `percent`siz — doira ichida son. Qiymat doim matn bilan ham. */
export function Ring({ label, text, percent, tone = 'default', onClick, big = false }: RingProps) {
  const count = percent === undefined;
  const fill = tone === 'danger' ? 'bg-danger-bg text-danger' : 'bg-surface-alt text-text';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl py-1 enabled:active:opacity-70"
    >
      <span
        className={`relative grid place-items-center rounded-full ${big ? 'size-32' : 'size-[72px]'} ${count ? fill : 'text-text'}`}
      >
        {!count && <Arc percent={percent ?? 0} tone={tone} />}
        <span
          className={`relative font-bold tabular-nums ${big ? 'text-3xl' : count ? 'text-[26px]' : text.length > 5 ? 'text-sm' : 'text-base'}`}
        >
          {text}
        </span>
      </span>
      <span className="text-center text-[13.5px] leading-tight text-text-muted">{label}</span>
    </button>
  );
}

/** Roʻyxat qatori boshidagi kichik halqa: natija foizi ichida yozilgan. */
export const RingMark = ({
  percent,
  text,
  tone,
}: Required<Pick<RingProps, 'text' | 'tone'>> & { percent: number }) => (
  <span className="relative grid size-14 shrink-0 place-items-center text-text">
    <Arc percent={percent} tone={tone} />
    <span
      className={`relative font-bold tabular-nums ${text.length > 4 ? 'text-[11.5px]' : 'text-[13.5px]'}`}
    >
      {text}
    </span>
  </span>
);

/** Halqalar qatori — oq karta. */
export const RingRow = ({ items }: { items: readonly RingProps[] }) => (
  <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-[18px] bg-bg px-1.5 py-2.5 desk:border desk:border-border">
    {items.map((i) => (
      <Ring key={i.label} {...i} />
    ))}
  </div>
);
