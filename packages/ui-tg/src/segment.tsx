interface Option<T extends string> {
  value: T;
  label: string;
}

interface PickProps<T extends string> {
  /** Ekran oʻquvchi uchun guruh nomi («Boʻlim», «Filtr»). */
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
}

/**
 * Tagiga chizilgan tablar (docs/redesign/DESIGN.md): sahifa ichidagi boʻlimlar («Davomat», «Baholar»).
 * Eski `Segmented` (kulrang quti) oʻrniga; R-17 gacha ikkalasi turadi.
 */
export function Segment<T extends string>({ label, value, options, onChange }: PickProps<T>) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-[22px] border-b border-border">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => !on && onChange(o.value)}
            className={`-mb-px min-h-11 border-b-[2.5px] text-base ${on ? 'border-text font-semibold text-text' : 'border-transparent font-medium text-text-muted'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Filtr (bittasi tanlanadi): «Hammasi», «Qarzdor», «Ota-onasiz». Telefonda gorizontal suriladi.
 * Koʻrinish 36 px, bosiladigan joy 44 px (tugma ichidagi boʻshliq hisobiga).
 */
export function Chips<T extends string>({ label, value, options, onChange }: PickProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="-mx-5 flex gap-2 overflow-x-auto px-5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => !on && onChange(o.value)}
            className="flex min-h-11 shrink-0 items-center"
          >
            <span
              className={`rounded-full px-3.5 text-sm font-medium leading-9 whitespace-nowrap ${on ? 'bg-night text-night-text' : 'text-text shadow-[inset_0_0_0_1.5px_var(--color-border)]'}`}
            >
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
