import type { Ref } from 'react';

/** `pull` — halqa toʻladi va strelka; `spin` — aylanadi; `done` — yashil ✓. */
export type PullPhase = 'pull' | 'spin' | 'done';

const SVG = {
  viewBox: '0 0 28 28',
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const LAYER = 'absolute inset-0 size-[30px]';

/** Tortilayotganda qancha toʻlgani: ikki yarim yoy oʻz boʻlagida aylanadi — faqat `transform`. */
export function fillRing(ring: HTMLElement, progress: number) {
  const p = Math.min(1, Math.max(0, progress));
  const [right, left] = ring.querySelectorAll<SVGElement>('[data-half]');
  if (!right || !left) return;
  // Boʻsh yarmi yashirin: aks holda yoyning dumaloq uchi chetda nuqta boʻlib koʻrinadi
  right.style.opacity = p > 0 ? '1' : '0';
  left.style.opacity = p > 0.5 ? '1' : '0';
  right.style.transform = `rotate(${Math.min(p, 0.5) * 360 - 180}deg)`;
  left.style.transform = `rotate(${Math.max(p - 0.5, 0) * 360 - 180}deg)`;
}

function Half({ side, arc }: { side: string; arc: string }) {
  return (
    <span className={`absolute top-0 h-[30px] w-[15px] overflow-hidden ${side}`}>
      <svg
        {...SVG}
        data-half
        className={`absolute top-0 size-[30px] stroke-primary ${side === 'left-0' ? 'left-0' : 'right-0'}`}
      >
        <path d={arc} strokeWidth="3" />
      </svg>
    </span>
  );
}

/** Oq doiracha: `badge` — joyi, koʻrinishi va holati; `ring` — toʻlishi va aylanishi. */
export function PullSpinner(p: { badge: Ref<HTMLDivElement>; ring: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={p.badge}
      data-pull-spinner
      data-phase="pull"
      aria-hidden
      className="group pointer-events-none absolute top-0 left-1/2 -ml-[23px] flex size-[46px] items-center justify-center rounded-full bg-bg opacity-0 shadow-[0_2px_10px_rgb(15_23_42/0.15)]"
      style={{ transform: 'translateY(-49px)' }}
    >
      <div className="relative size-[30px]">
        <div className="absolute inset-0 group-data-[phase=done]:opacity-0">
          <svg {...SVG} className={`${LAYER} stroke-primary/15`}>
            <circle cx="14" cy="14" r="10" strokeWidth="3" />
          </svg>
          <div ref={p.ring} className="absolute inset-0">
            <Half side="right-0" arc="M14 4a10 10 0 0 1 0 20" />
            <Half side="left-0" arc="M14 24a10 10 0 0 1 0-20" />
          </div>
        </div>
        <svg
          {...SVG}
          data-arrow
          className={`${LAYER} stroke-primary opacity-0 group-data-[phase=pull]:opacity-100`}
        >
          <path d="M14 9.8v8M10.8 14.8l3.2 3.2 3.2-3.2" strokeWidth="2" />
        </svg>
        <svg
          {...SVG}
          data-check
          className={`${LAYER} stroke-[#16a34a] opacity-0 group-data-[phase=done]:opacity-100`}
        >
          <path d="M9 14.5l3.5 3.5 7-7.5" strokeWidth="2.8" />
        </svg>
      </div>
    </div>
  );
}
