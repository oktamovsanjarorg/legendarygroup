/** Yoqish/oʻchirish tugmasi: koʻrinishi 50×30, bosiladigan joyi kamida 44 px (11-ux §3). */
export function Switch({
  on,
  label,
  disabled = false,
  onChange,
}: {
  on: boolean;
  /** Nimani yoqadi (ekran oʻquvchi uchun) — yozuvi yonida turadi. */
  label: string;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="group flex min-h-12 min-w-12 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
    >
      <span
        aria-hidden
        className={`flex h-[30px] w-[50px] items-center rounded-full p-[3px] transition-colors group-hover:brightness-95 ${on ? 'bg-primary' : 'bg-text-muted/40'}`}
      >
        <span
          className={`size-6 rounded-full bg-white shadow-sm transition-transform ${on ? 'translate-x-5' : ''}`}
        />
      </span>
    </button>
  );
}
