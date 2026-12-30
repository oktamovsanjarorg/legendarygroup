export interface HeroCell {
  key: string;
  /** Katta son: «800 000», «0/3». */
  value: string;
  /** Son ostida: «soʻm bugun tushdi». */
  label: string;
  /** Qo'shimcha belgi: «kecha 0 soʻm». */
  note?: string | undefined;
  onClick?: () => void;
}

/** Koʻk bosh karta: sahifaning bir-ikki eng muhim soni; bosilsa — toʻliq roʻyxat. */
export function HeroCard({ cells }: { cells: readonly HeroCell[] }) {
  // Hamma katakda son bir xil oʻlchamda; «128 450 000» kabi uzuni karta kengligiga qarab kichrayadi.
  const long = cells.some((c) => c.value.length > 10);
  const size = long ? 'text-[length:clamp(1.125rem,6.5cqw,1.625rem)]' : 'text-[1.625rem]';
  return (
    <div className="@container">
      <div
        className={`grid h-full overflow-hidden rounded-[20px] bg-primary text-primary-text ${cells.length > 1 ? 'grid-cols-[1.25fr_1fr]' : ''}`}
      >
        {cells.map((c, i) => (
          <button
            key={c.key}
            type="button"
            onClick={c.onClick}
            disabled={!c.onClick}
            className="relative flex min-w-0 flex-col items-start px-3.5 pt-3.5 pb-4 text-left enabled:active:bg-black/10 min-[375px]:px-4"
          >
            {i > 0 && (
              <span aria-hidden className="absolute inset-y-3.5 left-0 w-px bg-primary-text/25" />
            )}
            <span
              className={`leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums ${size}`}
            >
              {c.value}
            </span>
            <span className="text-[14.5px] leading-snug text-primary-text/90">{c.label}</span>
            {c.note && (
              <span className="mt-2 rounded-[9px] bg-black/20 px-2 py-0.5 text-[13px] font-medium">
                {c.note}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
