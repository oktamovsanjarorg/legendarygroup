import { ChevronDown, type LucideIcon, Search } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { CountBadge } from './count-badge.js';
import { type IconTone, ToneIcon } from './icon-tone.js';

export interface SideNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  /** Shu bandga tegishli, yo'li boshqacha boshlanadigan ekranlar (masalan, o'quvchi kartasi). */
  inner?: readonly string[];
  /** Bo'lim rangi: ikonka rangli kvadratda (bo'limlar bir qarashda ajraladi). */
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

function Item({ item, on, onSelect }: { item: SideNavItem; on: boolean; onSelect: () => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      aria-current={on ? 'page' : undefined}
      onClick={onSelect}
      className={`group flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors ${
        on
          ? 'bg-primary/10 font-semibold text-primary'
          : 'text-text hover:bg-surface active:bg-surface'
      }`}
    >
      {item.tone ? (
        <ToneIcon icon={Icon} tone={item.tone} size="sm" />
      ) : (
        <Icon
          className={`size-[18px] shrink-0 ${on ? 'text-primary' : 'text-text-muted group-hover:text-text'}`}
          aria-hidden
        />
      )}
      <span className="flex-1 truncate">{item.label}</span>
      {item.badge ? <CountBadge n={item.badge} /> : null}
    </button>
  );
}

interface GroupProps {
  group: SideNavGroup;
  current: string | null;
  open: boolean;
  onToggle: () => void;
  onSelect: (i: SideNavItem) => void;
}

/** Yig'iladigan bo'lim sarlavhasi: yopiqda kutayotganlar soni ko'rinadi. */
function GroupHead(p: GroupProps & { title: string; expanded: boolean; locked: boolean }) {
  const { group, title, expanded, locked } = p;
  const waiting = group.items.reduce((n, i) => n + (i.badge ?? 0), 0);
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={p.onToggle}
      disabled={locked}
      className="flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted hover:text-text disabled:hover:text-text-muted"
    >
      <span className="flex-1 text-left">{title}</span>
      {!expanded && waiting > 0 && <CountBadge n={waiting} />}
      <ChevronDown
        className={`size-3.5 transition-transform ${expanded ? '' : '-rotate-90'}`}
        aria-hidden
      />
    </button>
  );
}

function Group(p: GroupProps) {
  const { group, current } = p;
  const hasActive = group.items.some((i) => i.to === current);
  const expanded = !group.title || p.open || hasActive;
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef(expanded);
  // Endi ochilgan bo'lim pastda qolib ketmasin — o'zi ko'rinadigan joyga suriladi.
  useEffect(() => {
    if (expanded && !shown.current) box.current?.scrollIntoView?.({ block: 'nearest' });
    shown.current = expanded;
  }, [expanded]);
  return (
    <div ref={box} className="flex scroll-mb-8 flex-col gap-0.5">
      {group.title && (
        <GroupHead {...p} title={group.title} expanded={expanded} locked={hasActive} />
      )}
      {expanded &&
        group.items.map((i) => (
          <Item key={i.to} item={i} on={i.to === current} onSelect={() => p.onSelect(i)} />
        ))}
    </div>
  );
}

/**
 * Yon panel (T-164, T-174): kompyuterda barcha bo'limlar — asosiylari doim, qolganlari yig'iladigan
 * guruhlarda (faol bo'lim ochiq turadi). Tepada logo va qidiruv, pastda foydalanuvchi.
 * Telefon kengligida ko'rsatilmaydi (u yerda pastki menyu).
 */
export function SideNav({ groups, active, onSelect, brand, footer, search }: SideNavProps) {
  const current = activeItem(groups, active);
  const { open, toggle } = useOpenSections();
  return (
    <nav
      aria-label="Boʻlimlar"
      className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-border bg-bg"
    >
      {brand && <div className="px-4 pb-2 pt-4">{brand}</div>}
      {search && (
        <button
          type="button"
          onClick={search.onClick}
          className="mx-3 my-2 flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-[13px] text-text-muted transition-colors hover:border-primary/40 hover:text-text"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate text-left">{search.label}</span>
          {search.hint && (
            <kbd className="rounded border border-border bg-bg px-1.5 font-sans text-[11px] leading-5">
              {search.hint}
            </kbd>
          )}
        </button>
      )}
      {/* `min-h-0`: ro'yxat o'zi suriladi; pastki joy — oxirgi band chetga yopishib kesilmasin. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 pt-2 pb-8">
        {groups.map((g) => (
          <Group
            key={g.key}
            group={g}
            current={current}
            open={open.has(g.key)}
            onToggle={() => toggle(g.key)}
            // Aynan shu ekranda — hech narsa; ichki ekranda (guruh, o'quvchi) — ro'yxatga (T-246).
            onSelect={(i) => i.to !== active && onSelect(i)}
          />
        ))}
      </div>
      {footer && <div className="border-t border-border p-2">{footer}</div>}
    </nav>
  );
}
