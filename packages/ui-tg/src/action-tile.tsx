import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { type IconTone, ToneIcon } from './icon-tone.js';

export interface QuickAction {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Son belgisi (kutayotgan ishlar). */
  badge?: number;
  /** Bo'lim rangi (sukut — ko'k). */
  tone?: IconTone;
  /** Havola (`tel:`): boʻlsa — tugma oʻrniga havola, bosilganda telefon ochiladi. */
  href?: string;
  onClick?: () => void;
}

/** 4 tagacha tugma: bir qatorda; tor telefonda (< 375 px) 2 × 2, ikonka yozuv yonida. */
const ONE_ROW = {
  grid: 'grid-cols-2 min-[375px]:grid-cols-4',
  tile: 'flex-row justify-start gap-2 px-2.5 py-2 text-left text-[13px] min-[375px]:flex-col min-[375px]:justify-start min-[375px]:gap-1.5 min-[375px]:px-0.5 min-[375px]:py-2.5 min-[375px]:text-center min-[375px]:text-xs',
};
const DESK_PILL = 'desk:flex-row desk:gap-2 desk:py-1.5 desk:pl-2 desk:pr-4 desk:text-sm';
/** Yonidagi balandroq karta bilan teng choʻzilganda ikonka va yozuv oʻrtada. */
const DESK_FILL = 'desk:justify-center!';
/** Toʻrttadan kam boʻlsa — qatorni toʻldiradi, oʻng tomonda boʻsh joy qolmaydi. */
const FEW: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2' };
/** Uchta va beshta — tor telefonda ham ikonka tepada, boʻsh katak qolmaydi: 3 · 3 + 2. */
const ODD: Record<number, string> = {
  3: 'grid-cols-3',
  5: 'grid-cols-6 [&>*]:col-span-2 [&>*:nth-child(n+4)]:col-span-3',
};
const MANY = {
  grid: 'grid-cols-3 sm:grid-cols-4',
  tile: 'flex-col justify-start gap-1.5 px-1 py-2.5 text-center text-xs',
};

/**
 * Tezkor amallar (Q-113): tab ildiz ekranlarida asosiy amal — kontent ichidagi plitka.
 * MainButton tab ildizida ishlatilmaydi: u pastki menyu ostida chiqib, menyuni siljitadi.
 */
export function QuickActions({
  items,
  oneRow,
  fill,
}: {
  items: readonly QuickAction[];
  oneRow?: boolean;
  /** Kompyuterda ham butun kenglikda teng ustunlar (tor panelda qator sinmaydi). */
  fill?: boolean;
}) {
  if (items.length === 0) return null;
  const odd = ODD[items.length];
  const look = oneRow && !odd ? ONE_ROW : MANY;
  const grid = odd ?? ((oneRow && FEW[items.length]) || look.grid);
  return (
    <div className={`grid gap-2 ${fill ? '' : 'desk:flex desk:flex-wrap'} ${grid}`}>
      {items.map((a) => (
        <Tile
          key={a.key}
          action={a}
          className={`relative flex min-w-0 items-center rounded-2xl bg-bg font-medium text-text transition-colors hover:bg-surface active:bg-surface desk:border desk:border-border desk:hover:border-primary/40 desk:hover:bg-bg ${fill ? DESK_FILL : DESK_PILL} ${look.tile}`}
        >
          <ToneIcon icon={a.icon} tone={a.tone ?? 'blue'} />
          <span className="min-w-0 leading-tight">{a.label}</span>
          {a.badge ? (
            <span
              aria-hidden
              className="absolute top-1.5 right-1.5 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] leading-5 font-bold text-primary-text tabular-nums desk:static desk:ml-1"
            >
              {a.badge > 99 ? '99+' : a.badge}
            </span>
          ) : null}
        </Tile>
      ))}
    </div>
  );
}

function Tile(p: { action: QuickAction; className: string; children: ReactNode }) {
  const { label, badge, href, onClick } = p.action;
  const name = badge ? `${label} (${badge})` : undefined;
  if (href)
    return (
      <a href={href} aria-label={name} className={p.className}>
        {p.children}
      </a>
    );
  return (
    <button type="button" onClick={onClick} aria-label={name} className={p.className}>
      {p.children}
    </button>
  );
}
