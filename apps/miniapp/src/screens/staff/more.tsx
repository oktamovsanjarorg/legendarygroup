import { miniappMessages as t, normalizeUz } from '@lg/i18n';
import { CountBadge, ListItem, type QuickAction, SearchField, Section, ToneIcon } from '@lg/ui-tg';
import { LayoutGrid } from 'lucide-react';
import { useState } from 'react';
import type { StaffMenu, StaffMenuItem, StaffMenuKey } from '../../data/staff-menu.js';
import { STAFF_ICONS, toneOf } from './menu-icons.js';

const m = t.staffMore;

/** Band yonidagi son: nechta ish kutyapti. */
export type MenuCounts = Partial<Record<StaffMenuKey, number | undefined>>;
/** Band ostidagi qisqa izoh. */
export type MenuNotes = Partial<Record<StaffMenuKey, string | undefined>>;

interface MenuRowsProps {
  title?: string;
  items: readonly StaffMenuItem[];
  counts?: MenuCounts | undefined;
  notes?: MenuNotes | undefined;
  onOpen: (item: StaffMenuItem) => void;
  /** Kompyuterda keng kartada ikki ustun. */
  columns?: boolean;
  children?: React.ReactNode;
}

/** Menyu bandlari: rangli belgi, nomi, soni. «Yana», «Boshqa imkoniyatlar» va «Moliya»da bir xil. */
export function MenuRows({
  title,
  items,
  counts = {},
  notes = {},
  onOpen,
  columns = false,
  children,
}: MenuRowsProps) {
  return (
    <Section columns={columns} {...(title ? { title } : {})}>
      {items.map((i) => {
        const n = counts[i.key];
        return (
          <ListItem
            key={i.key}
            before={<ToneIcon icon={STAFF_ICONS[i.key]} tone={toneOf(i.key)} />}
            title={m.items[i.key]}
            subtitle={notes[i.key]}
            after={n ? <CountBadge n={n} /> : undefined}
            chevron
            onClick={() => onOpen(i)}
          />
        );
      })}
      {children}
    </Section>
  );
}

/** Oʻsha bandlar tugma koʻrinishida («Bugun», «Moliya»). */
export const quickActions = (
  items: readonly StaffMenuItem[],
  onOpen: (item: StaffMenuItem) => void,
): QuickAction[] =>
  items.map((i) => ({
    key: i.key,
    label: m.items[i.key],
    icon: STAFF_ICONS[i.key],
    tone: toneOf(i.key),
    onClick: () => onOpen(i),
  }));

/** «Xodimlar, kassa, kurslar va yana 13 ta» — ichida nima borligi bir qarashda. */
const PREVIEW: readonly StaffMenuKey[] = ['people', 'cash', 'courses'];
export function otherPreview(other: StaffMenu['other']): string {
  const all = other.flatMap((g) => g.items);
  const first = all.filter((i) => PREVIEW.includes(i.key));
  const rest = all.filter((i) => !first.includes(i));
  const shown = [...PREVIEW.flatMap((key) => first.filter((i) => i.key === key)), ...rest].slice(
    0,
    PREVIEW.length,
  );
  const names = shown
    .map((i, n) => (n === 0 || i.key === 'assistant' ? m.items[i.key] : lowerFirst(m.items[i.key])))
    .join(', ');
  const more = all.length - shown.length;
  return more > 0 ? m.otherRest.replace('{names}', names).replace('{n}', String(more)) : names;
}
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Telefonda ustma-ust, kompyuterda boʻlimlar yonma-yon. */
const GRID = 'flex flex-col gap-4 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5';

export interface StaffMoreViewProps {
  menu: StaffMenu;
  /** Ism va rol — kim boʻlib kirgani. */
  who: string;
  counts?: MenuCounts;
  notes?: MenuNotes;
  onOpen: (item: StaffMenuItem) => void;
  onOther: () => void;
}

/** MS-06 Yana (T-545): koʻp ishlatiladigan 8 tagacha band va «Boshqa imkoniyatlar». */
export function StaffMoreView({ menu, who, counts, notes, onOpen, onOther }: StaffMoreViewProps) {
  const other = menu.other.length > 0 && (
    <ListItem
      before={<ToneIcon icon={LayoutGrid} tone="rose" />}
      title={m.other}
      subtitle={otherPreview(menu.other)}
      chevron
      onClick={onOther}
    />
  );
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{m.title}</h1>
        <p className="truncate text-base text-text-muted">{who}</p>
      </header>
      <div className={GRID}>
        {menu.more.map((g) => (
          <div key={g.key} className={g.key === 'inbox' ? 'col-span-full' : undefined}>
            <MenuRows
              {...(g.key === 'inbox' ? { columns: true } : { title: t.sideMenu[g.key] })}
              items={g.items}
              counts={counts}
              notes={notes}
              onOpen={onOpen}
            >
              {g.key === 'center' && other}
            </MenuRows>
          </div>
        ))}
      </div>
    </main>
  );
}

export interface StaffOtherViewProps {
  menu: StaffMenu;
  counts?: MenuCounts;
  onOpen: (item: StaffMenuItem) => void;
}

/** Kam ishlatiladigan bandlar (T-545). Qidiruv hamma ruxsat etilgan banddan topadi. */
export function StaffOtherView({ menu, counts, onOpen }: StaffOtherViewProps) {
  const [query, setQuery] = useState('');
  const q = normalizeUz(query.trim());
  const found = menu.all.filter((i) => normalizeUz(m.items[i.key]).includes(q));
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3 desk:@container">
      <h1 className="px-1 text-2xl font-bold text-text">{m.other}</h1>
      <div className="desk:w-full desk:max-w-md">
        <SearchField
          value={query}
          placeholder={m.search}
          clearLabel={m.clear}
          onChange={setQuery}
        />
      </div>
      {q === '' && (
        <div className={`${GRID} @4xl:grid-cols-3`}>
          {menu.other.map((g) => (
            <MenuRows
              key={g.section}
              title={m.sections[g.section]}
              items={g.items}
              counts={counts}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
      {q !== '' && found.length > 0 && (
        <MenuRows items={found} counts={counts} onOpen={onOpen} columns />
      )}
      {q !== '' && found.length === 0 && (
        <p className="px-1 text-base text-text-muted">{m.empty}</p>
      )}
    </main>
  );
}
