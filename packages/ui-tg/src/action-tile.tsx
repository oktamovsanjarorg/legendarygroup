import type { LucideIcon } from 'lucide-react';
import { type IconTone, ToneIcon } from './icon-tone.js';

export interface QuickAction {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Son belgisi (kutayotgan ishlar). */
  badge?: number;
  /** Bo'lim rangi (sukut — ko'k). */
  tone?: IconTone;
  onClick: () => void;
}

/** 4 tagacha tugma: bir qatorda; tor telefonda (< 375 px) 2 × 2, ikonka yozuv yonida. */
const ONE_ROW = {
  grid: 'grid-cols-2 min-[375px]:grid-cols-4',
  tile: 'flex-row justify-start gap-2 px-2.5 py-2 text-left text-[13px] min-[375px]:flex-col min-[375px]:justify-start min-[375px]:gap-1.5 min-[375px]:px-0.5 min-[375px]:py-2.5 min-[375px]:text-center min-[375px]:text-xs',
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
}: {
  items: readonly QuickAction[];
  oneRow?: boolean;
}) {
  if (items.length === 0) return null;
  const look = oneRow ? ONE_ROW : MANY;
  return (
    <div className={`grid gap-2 desk:flex desk:flex-wrap ${look.grid}`}>
      {items.map((a) => (
        <button
          key={a.key}
          type="button"
          onClick={a.onClick}
          aria-label={a.badge ? `${a.label} (${a.badge})` : undefined}
          className={`relative flex min-w-0 items-center rounded-2xl bg-bg font-medium text-text transition-colors hover:bg-surface active:bg-surface desk:flex-row desk:gap-2 desk:border desk:border-border desk:py-1.5 desk:pl-2 desk:pr-4 desk:text-sm desk:hover:border-primary/40 desk:hover:bg-bg ${look.tile}`}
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
        </button>
      ))}
    </div>
  );
}
