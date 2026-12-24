import { ChevronDown, LayoutGrid, type LucideIcon, Search } from 'lucide-react';
import { type ReactNode, useState } from 'react';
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
  /** Kam ishlatiladigan bandlar: telefondagi «☰» panelda ham yigʻiq turadi, bosilsa ochiladi (T-530). */
  fold?: boolean;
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

/**
 * Ochiq bo'limlar — shu qurilmada eslab qolinadi (xatoda — hammasi yopiq, faol bo'lim ochiq).
 * Telefon panelida (`remember: false`) — har ochilishda yigʻiq: menyu qisqa boshlanadi (T-530).
 */
function useOpenSections(remember: boolean) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => {
    if (!remember) return new Set();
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
      if (!remember) return next;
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
    <span className="min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold leading-5 text-primary-text tabular-nums">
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
  const size = large ? 'h-12 gap-3 text-[15px]' : 'h-10 gap-2.5 text-[13px]';
  return (
    <button
      type="button"
      aria-current={on ? 'page' : undefined}
      onClick={onSelect}
      className={`group flex w-full items-center rounded-lg px-2.5 text-left transition-colors ${size} ${
        on
          ? 'bg-primary/10 font-semibold text-primary'
          : 'text-text hover:bg-surface active:bg-surface'
      }`}
    >
      {item.tone ? (
        <ToneIcon icon={Icon} tone={item.tone} size={large ? 'md' : 'sm'} />
      ) : (
        <Icon
          className={`size-[18px] shrink-0 ${on ? 'text-primary' : 'text-text-muted group-hover:text-text'}`}
          aria-hidden
        />
      )}
      <span className="flex-1 truncate">{item.label}</span>
      {item.badge ? <Badge n={item.badge} /> : null}
    </button>
  );
}

/** Yig'iladigan bo'lim sarlavhasi (telefon paneli): band kabi yirik qator — barmoq uchun. */
function FoldRow(p: {
  title: string;
  waiting: number;
  expanded: boolean;
  locked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={p.expanded}
      onClick={p.onToggle}
      disabled={p.locked}
      className="flex h-12 w-full items-center gap-3 rounded-lg px-2.5 text-left text-[15px] text-text transition-colors hover:bg-surface active:bg-surface"
    >
      <ToneIcon icon={LayoutGrid} tone="slate" size="md" />
      <span className="flex-1 truncate">{p.title}</span>
      {!p.expanded && p.waiting > 0 && <Badge n={p.waiting} />}
      <ChevronDown
        className={`size-5 shrink-0 text-text-muted transition-transform ${p.expanded ? '' : '-rotate-90'}`}
        aria-hidden
      />
    </button>
  );
}

interface GroupProps {
  group: SideNavGroup;
  current: string | null;
  open: boolean;
  onToggle: () => void;
  onSelect: (i: SideNavItem) => void;
  /** Yig'ilmaydi: sarlavha — oddiy matn (telefon paneli). */
  fixed?: boolean;
}

/** Bo'lim sarlavhasi: telefonda — matn yoki yig'iladigan qator, kompyuterda — yig'iladigan. */
function GroupHead(p: GroupProps & { title: string; expanded: boolean; locked: boolean }) {
  const { group, title, expanded, locked } = p;
  const waiting = group.items.reduce((n, i) => n + (i.badge ?? 0), 0);
  if (p.fixed && group.fold) return <FoldRow {...p} waiting={waiting} />;
  if (p.fixed)
    return (
      <p className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
        {title}
      </p>
    );
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={p.onToggle}
      disabled={locked}
      className="flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted hover:text-text disabled:hover:text-text-muted"
    >
      <span className="flex-1 text-left">{title}</span>
      {!expanded && waiting > 0 && <Badge n={waiting} />}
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
  return (
    <div className="flex flex-col gap-0.5">
      {group.title && (
        <GroupHead {...p} title={group.title} expanded={expanded} locked={hasActive} />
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
  const { open, toggle } = useOpenSections(!allOpen);
  return (
    <nav
      aria-label="Boʻlimlar"
      className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-border bg-bg ${allOpen ? 'w-72' : 'w-64'}`}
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
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-2 py-2">
        {groups.map((g) => (
          <Group
            key={g.key}
            group={g}
            current={current}
            open={(allOpen && !g.fold) || open.has(g.key)}
            fixed={allOpen}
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
