import type { LucideIcon } from 'lucide-react';

export interface TabItem {
  /** docs/ux/screens.md ekran ID'si (MT-01, MG-01 ...). */
  screen: string;
  to: string;
  label: string;
  icon: LucideIcon;
  /** Son belgisi (masalan, navbatdagi cheklar). */
  badge?: number;
}

interface TabBarProps {
  items: readonly TabItem[];
  active: string;
  onSelect: (item: TabItem) => void;
}

/** Suzuvchi panel egallaydigan balandlik: sahifa osti shuncha joy qoldiradi. */
export const TAB_BAR_SPACE = 'calc(var(--lg-safe-bottom, 0px) + 96px)';

const Badge = ({ n }: { n: number }) => (
  <span
    aria-hidden
    className="absolute -top-0.5 left-[calc(50%+4px)] min-w-[17px] rounded-full bg-danger px-1 text-center text-[11px] leading-[17px] font-bold text-primary-text tabular-nums"
  >
    {n > 99 ? '99+' : n}
  </span>
);

/**
 * Pastki menyu (11-ux §2): chetdan ajralgan yumaloq suzuvchi panel (egasi, 2026-12-29). Ichki
 * sahifada ham bosiladi: belgilangan tab o'z boshiga qaytaradi. Yozuvi uzun bo'lim qisilmaydi:
 * qolgan joy teng bo'linadi (320 px da 5 tab sig'adi). Orqasi sahifa fonida: uzun ro'yxat panel
 * ostidan va chetidan ko'rinib turmaydi (egasi, 2026-12-30).
 */
export function TabBar({ items, active, onSelect }: TabBarProps) {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-surface"
        style={{ height: 'calc(var(--lg-safe-bottom, 0px) + 88px)' }}
      />
      <nav
        className="fixed inset-x-3 z-10 mx-auto flex h-[68px] max-w-lg rounded-3xl bg-bg px-1.5 pt-2 pb-[9px] shadow-[0_6px_22px_rgb(11_20_46/0.18)]"
        style={{ bottom: 'calc(var(--lg-safe-bottom, 0px) + 12px)' }}
      >
        {items.map((item) => {
          const on = item.to === active;
          const Icon = item.icon;
          return (
            <button
              key={item.to}
              type="button"
              aria-current={on ? 'page' : undefined}
              aria-label={item.badge ? `${item.label} (${item.badge})` : undefined}
              onClick={() => onSelect(item)}
              className={`flex min-w-max flex-[1_0_0] flex-col items-center justify-between text-[clamp(11px,3.3vw,12.5px)] leading-tight whitespace-nowrap ${on ? 'font-bold text-primary' : 'font-medium text-text-muted'}`}
            >
              <span
                className={`relative grid h-8 w-[clamp(44px,15vw,58px)] place-items-center rounded-2xl ${on ? 'bg-primary/12' : ''}`}
              >
                <Icon className="size-[25px]" strokeWidth={1.9} aria-hidden />
                {item.badge ? <Badge n={item.badge} /> : null}
              </span>
              {item.label}
            </button>
          );
        })}
      </nav>
    </>
  );
}
