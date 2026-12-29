/** Qizil son belgisi: nechta ish kutyapti (99 dan koʻpi — «99+»). */
export function CountBadge({ n }: { n: number }) {
  return (
    <span className="inline-block min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold leading-5 text-primary-text tabular-nums">
      {n > 99 ? '99+' : n}
    </span>
  );
}
