/**
 * Nur tasmasi (docs/redesign/DESIGN.md «G'oya»): har dars yoki savol — bitta nur.
 * Holat rangdan tashqari shakl bilan ham farqlanadi: toʻla doira, yarim doira, boʻsh halqa, nuqta.
 */
export type NurMark =
  /** keldi / toʻgʻri */
  | 'on'
  /** kechikdi */
  | 'half'
  /** kelmadi / xato */
  | 'off'
  /** dars hali boʻlmagan / javobsiz */
  | 'none';

/** Qaysi fonda: `night` — tun bloki ichida, `paper` — oq sahifada. */
export type NurSurface = 'night' | 'paper';

const RING = 'shadow-[inset_0_0_0_2px_var(--ring)]';
const HALF = 'bg-[linear-gradient(90deg,var(--color-light)_50%,transparent_50%)]';

const DOT: Record<NurSurface, Record<NurMark, string>> = {
  night: {
    on: 'bg-light shadow-[0_0_10px_color-mix(in_srgb,var(--color-light)_55%,transparent)]',
    half: `${HALF} ${RING} [--ring:var(--color-light)]`,
    off: `${RING} [--ring:var(--color-night-danger)]`,
    none: '',
  },
  paper: {
    on: 'bg-light shadow-[inset_0_0_0_1.5px_var(--color-light-edge)]',
    half: `${HALF} shadow-[inset_0_0_0_1.5px_var(--color-light-edge)]`,
    off: `${RING} [--ring:var(--color-danger)]`,
    none: '',
  },
};

const CORE: Record<NurSurface, string> = {
  night: 'bg-night-muted/35',
  paper: 'bg-border-strong',
};

interface DotProps {
  mark: NurMark;
  on?: NurSurface;
  size?: 'md' | 'sm';
}

/** Bitta nur belgisi (tasma, izohlar roʻyxati, davomat qatori). Bezak: maʼnosi yonidagi matnda. */
export function NurDot({ mark, on = 'paper', size = 'md' }: DotProps) {
  const box = size === 'sm' ? 'size-3' : 'size-4';
  return (
    <span
      aria-hidden
      data-mark={mark}
      className={`grid shrink-0 place-items-center rounded-full ${box} ${DOT[on][mark]}`}
    >
      {mark === 'none' && <span className={`size-1 rounded-full ${CORE[on]}`} />}
    </span>
  );
}

interface StripProps {
  marks: readonly NurMark[];
  /** Soʻz bilan xulosa («9 darsdan 7 tasiga keldi») — ekran oʻquvchi shuni oʻqiydi. */
  label: string;
  on?: NurSurface;
  size?: 'md' | 'sm';
}

export function NurStrip({ marks, label, on = 'paper', size = 'md' }: StripProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`flex flex-wrap items-center ${size === 'sm' ? 'gap-[5px]' : 'gap-[7px]'}`}
    >
      {marks.map((m, i) => (
        <NurDot key={i} mark={m} on={on} size={size} />
      ))}
    </div>
  );
}

interface LegendProps {
  items: readonly { mark: NurMark; label: string }[];
  on?: NurSurface;
}

/** Belgilar izohi: tasma birinchi marta koʻrsatilgan joyda. */
export function NurLegend({ items, on = 'paper' }: LegendProps) {
  return (
    <ul
      className={`flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] ${on === 'night' ? 'text-night-muted' : 'text-text-muted'}`}
    >
      {items.map((i) => (
        <li key={i.mark} className="inline-flex items-center gap-1.5">
          <NurDot mark={i.mark} on={on} size="sm" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
