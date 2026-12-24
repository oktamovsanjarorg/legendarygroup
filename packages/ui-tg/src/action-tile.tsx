import type { LucideIcon } from 'lucide-react';
import { ICON_TONES, type IconTone } from './icon-tone.js';

export interface QuickAction {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Son belgisi (kutayotgan ishlar). */
  badge?: number;
  /** Bo'lim rangi (sukut — asosiy rang). */
  tone?: IconTone;
  onClick: () => void;
}

/**
 * Tezkor amallar (Q-113): tab ildiz ekranlarida asosiy amal — kontent ichidagi plitka.
 * MainButton tab ildizida ishlatilmaydi: u pastki menyu ostida chiqib, menyuni siljitadi.
 */
export function QuickActions({
  items,
  oneRow,
}: {
  items: readonly QuickAction[];
  /** 4 tagacha qisqa yorliq — bitta qatorda (tor telefonda 2 × 2). */
  oneRow?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <div
      className={`grid gap-2 desk:flex desk:flex-wrap ${oneRow ? 'grid-cols-2 min-[360px]:grid-cols-4' : 'grid-cols-3 sm:grid-cols-4'}`}
    >
      {items.map((a) => {
        const Icon = a.icon;
        return (
          <button
            key={a.key}
            type="button"
            onClick={a.onClick}
            aria-label={a.badge ? `${a.label} (${a.badge})` : undefined}
            className="relative flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl bg-bg px-1 py-2 text-center text-xs font-medium text-text transition-colors hover:bg-surface active:bg-surface desk:min-h-10 desk:flex-row desk:gap-2 desk:border desk:border-border desk:py-1.5 desk:pl-1.5 desk:pr-4 desk:text-sm desk:hover:border-primary/40 desk:hover:bg-bg"
          >
            <span
              className={`flex size-10 items-center justify-center rounded-full desk:size-7 desk:rounded-lg ${a.tone ? ICON_TONES[a.tone] : 'bg-primary/10 text-primary'}`}
            >
              <Icon className="size-5 desk:size-4" aria-hidden />
            </span>
            <span className="leading-tight">{a.label}</span>
            {a.badge ? (
              <span
                aria-hidden
                className="absolute right-2 top-2 desk:static desk:ml-1 min-w-5 rounded-full bg-danger px-1 text-[11px] font-bold leading-5 text-primary-text tabular-nums"
              >
                {a.badge > 99 ? '99+' : a.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
