import { ChevronDown, type LucideIcon, Search } from 'lucide-react';
import { type CSSProperties, type ReactNode, useState } from 'react';
import type { IconTone } from './icon-tone.js';

export interface SideNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  /** Shu bandga tegishli, yo'li boshqacha boshlanadigan ekranlar (masalan, o'quvchi kartasi). */
  inner?: readonly string[];
  /** Endi chizilmaydi (redesign: rangli ikonka kataklari yo'q); R-17 da olib tashlanadi. */
  tone?: IconTone;
}

export interface SideNavGroup {
  key: string;
  /** Sarlavhasiz guruh — doim ochiq (asosiy bo'limlar). */
  title?: string;
  items: readonly SideNavItem[];
}

export interface SideNavSearch {
  label: string;
  /** Klaviatura yorlig'i, masalan «Ctrl K». */
  hint?: string;
  onClick: () => void;
}

interface SideNavProps {
  groups: readonly SideNavGroup[];
  /** Joriy yo'l: eng uzun mos prefiks faol bo'ladi. */
  active: string;
  onSelect: (item: SideNavItem) => void;
  /** Yuqorida: logo va nom. */
  brand?: ReactNode;
  /** Pastda: foydalanuvchi. */
  footer?: ReactNode;
  search?: SideNavSearch;
  /** Hamma bo'lim doim ochiq (telefondagi «☰» paneli — eski «Menyu» sahifasi kabi bir qarashda). */
  allOpen?: boolean;
}

/** Eng uzun mos yo'l: `/staff/student/1` ichida «O'quvchilar» faol. */
export function activeItem(groups: readonly SideNavGroup[], path: string): string | null {
  const under = (base: string) =>
    base === '/' ? path === '/' : path === base || path.startsWith(`${base}/`);
  let best: { to: string; length: number } | null = null;
  for (const i of groups.flatMap((g) => g.items))
    for (const base of [i.to, ...(i.inner ?? [])])
      if (under(base) && base.length > (best?.length ?? 0))
        best = { to: i.to, length: base.length };
  return best?.to ?? null;
}

const STORE = 'lg_side_open';

/** Panel ichida semantik ranglar tun qiymatlarida: `brand`/`footer` kodi oʻzgarmasdan oʻqiladi. */
const NIGHT_SCOPE = {
  '--color-bg': 'var(--lg-night)',
  '--color-text': 'var(--lg-night-text)',
  '--color-text-muted': 'var(--lg-night-muted)',
  '--color-border': 'var(--lg-night-alt)',
  '--color-surface': 'var(--lg-night-alt)',
  '--color-surface-alt': 'var(--lg-night-alt)',
  '--color-primary': 'var(--lg-night-text)',
  '--color-link': 'var(--lg-night-text)',
} as CSSProperties;

/** Ochiq bo'limlar — shu qurilmada eslab qolinadi (xatoda — hammasi yopiq, faol bo'lim ochiq). */
function useOpenSections() {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(STORE) ?? '[]') as string[]);
    } catch {
      return new Set();
    }
  });
  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        localStorage.setItem(STORE, JSON.stringify([...next]));
      } catch {
        // Saqlab bo'lmasa — faqat shu sessiyada.
      }
      return next;
    });
  return { open, toggle };
}

function Badge({ n }: { n: number }) {
  return (
    <span className="min-w-5 rounded-full bg-light px-1.5 text-center text-xs font-semibold leading-5 text-night tabular-nums">
      {n > 99 ? '99+' : n}
    </span>
  );
}

function Item({
  item,
  on,
  onSelect,
  large,
}: {
  item: SideNavItem;
  on: boolean;
  onSelect: () => void;
  /** Telefondagi «☰» panel: barmoq uchun kattaroq qator (Sanjar, 2026-12-15: «qatorlar mitti»). */
  large?: boolean | undefined;
}) {
  const Icon = item.icon;
  const size = large ? 'h-12 gap-3 text-base' : 'h-[42px] gap-3 text-[15px]';
  return (
    <button
      type="button"
      aria-current={on ? 'page' : undefined}
      onClick={onSelect}
      className={`flex w-full items-center rounded-[10px] px-2.5 text-left font-medium transition-colors ${size} ${
        on
          ? 'bg-night-alt text-night-text shadow-[inset_3px_0_0_var(--color-light)]'
          : 'text-night-muted hover:bg-night-alt hover:text-night-text active:bg-night-alt'
      }`}
    >
      <Icon className="size-5 shrink-0" strokeWidth={1.8} aria-hidden />
      <span className="flex-1 truncate">{item.label}</span>
      {item.badge ? <Badge n={item.badge} /> : null}
    </button>
  );
}

function Group(p: {
  group: SideNavGroup;
  current: string | null;
  open: boolean;
  onToggle: () => void;
  onSelect: (i: SideNavItem) => void;
  /** Yig'ilmaydi: sarlavha — oddiy matn. */
  fixed?: boolean;
}) {
  const { group, current } = p;
  const hasActive = group.items.some((i) => i.to === current);
  const expanded = !group.title || p.open || hasActive;
  const waiting = group.items.reduce((n, i) => n + (i.badge ?? 0), 0);
  return (
    <div className="flex flex-col gap-0.5">
      {group.title && p.fixed && (
        <p className="px-2.5 pt-2 pb-1 text-[12.5px] text-night-muted">{group.title}</p>
      )}
      {group.title && !p.fixed && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={p.onToggle}
          disabled={hasActive}
          className="flex h-8 items-center gap-1 rounded-md px-2.5 text-[12.5px] text-night-muted hover:text-night-text disabled:hover:text-night-muted"
        >
          <span className="flex-1 text-left">{group.title}</span>
          {!expanded && waiting > 0 && <Badge n={waiting} />}
          <ChevronDown
            className={`size-3.5 transition-transform ${expanded ? '' : '-rotate-90'}`}
            aria-hidden
          />
        </button>
      )}
      {expanded &&
        group.items.map((i) => (
          <Item
            key={i.to}
            item={i}
            on={i.to === current}
            large={p.fixed}
            onSelect={() => p.onSelect(i)}
          />
        ))}
    </div>
  );
}

/**
 * Yon panel (T-164, T-174): kompyuterda barcha bo'limlar — asosiylari doim, qolganlari yig'iladigan
 * guruhlarda (faol bo'lim ochiq turadi). Tepada logo va qidiruv, pastda foydalanuvchi.
 * Telefon kengligida ko'rsatilmaydi (u yerda pastki menyu).
 * Redesign: panel «tun» rangida, faol band `light` chizig'i bilan. Ichidagi `brand`/`footer` semantik
 * ranglarni (`text-text`, `border-border`...) ishlatadi — ular panel ichida tun qiymatlariga bog'lanadi.
 */
export function SideNav({
  groups,
  active,
  onSelect,
  brand,
  footer,
  search,
  allOpen,
}: SideNavProps) {
  const current = activeItem(groups, active);
  const { open, toggle } = useOpenSections();
  return (
    <nav
      aria-label="Boʻlimlar"
      className={`sticky top-0 flex h-screen shrink-0 flex-col bg-night text-night-muted ${allOpen ? 'w-72' : 'w-[232px]'}`}
      style={NIGHT_SCOPE}
    >
      {brand && <div className="px-4 pb-2 pt-4">{brand}</div>}
      {search && (
        <button
          type="button"
          onClick={search.onClick}
          className="mx-3 my-2 flex h-10 items-center gap-2 rounded-[10px] bg-night-alt px-2.5 text-sm text-night-muted transition-colors hover:text-night-text"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate text-left">{search.label}</span>
          {search.hint && (
            <kbd className="rounded bg-night px-1.5 font-sans text-[11px] leading-5">
              {search.hint}
            </kbd>
          )}
        </button>
      )}
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-2 py-2">
        {groups.map((g) => (
          <Group
            key={g.key}
            group={g}
            current={current}
            open={allOpen || open.has(g.key)}
            fixed={allOpen}
            onToggle={() => toggle(g.key)}
            // Aynan shu ekranda — hech narsa; ichki ekranda (guruh, o'quvchi) — ro'yxatga (T-246).
            onSelect={(i) => i.to !== active && onSelect(i)}
          />
        ))}
      </div>
      {footer && <div className="border-t border-night-alt p-2">{footer}</div>}
    </nav>
  );
}
