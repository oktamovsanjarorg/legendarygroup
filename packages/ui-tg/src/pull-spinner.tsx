import type { Ref } from 'react';

const RING =
  'absolute top-0 size-5 rounded-full border-[2.5px] border-transparent border-t-primary border-r-primary';
/** Tortilayotganda qancha toʻlgani: ikki yarim halqa oʻz boʻlagida aylanadi — faqat `transform`. */
export function fillRing(ring: HTMLElement, progress: number) {
  const p = Math.min(1, Math.max(0, progress));
  const [right, left] = ring.querySelectorAll<HTMLElement>('[data-half]');
  if (!right || !left) return;
  right.style.transform = `rotate(${-135 + Math.min(p, 0.5) * 360}deg)`;
  left.style.transform = `rotate(${45 + Math.max(p - 0.5, 0) * 360}deg)`;
}

/** Koʻk doiracha: `badge` — joyi va koʻrinishi, `ring` — toʻlishi va aylanishi. */
export function PullSpinner(p: { badge: Ref<HTMLDivElement>; ring: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={p.badge}
      data-pull-spinner
      aria-hidden
      className="pointer-events-none absolute top-0 left-1/2 -ml-[18px] flex size-9 items-center justify-center rounded-full bg-bg opacity-0 shadow-[0_2px_10px_rgb(11_20_46/0.22)]"
      style={{ transform: 'translateY(-46px)' }}
    >
      <div ref={p.ring} className="relative size-5">
        <span className="absolute top-0 right-0 h-5 w-2.5 overflow-hidden">
          <span data-half className={`${RING} right-0`} />
        </span>
        <span className="absolute top-0 left-0 h-5 w-2.5 overflow-hidden">
          <span data-half className={`${RING} left-0`} />
        </span>
      </div>
    </div>
  );
}
