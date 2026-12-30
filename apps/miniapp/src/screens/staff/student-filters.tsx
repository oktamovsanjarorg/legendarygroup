import { miniappMessages as t } from '@lg/i18n';
import {
  BottomSheet,
  FilterBar,
  FilterSelect,
  Pills,
  PrimaryButton,
  SectionTitle,
  Segmented,
  useBackButton,
} from '@lg/ui-tg';
import { SlidersHorizontal, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  type FanOption,
  hiddenFilters,
  pickArchive,
  pickFan,
  pickGroup,
  ROSTER_SORTS,
  ROSTER_START,
  type RosterFilters,
  type RosterMark,
  type RosterView,
  toggleMark,
} from '../../data/student-roster.js';

const c = t.students;
const ALL = 'all';
const fill = (tpl: string, n: number | string) => tpl.replace('{n}', String(n));

export interface FilterProps {
  filters: RosterFilters;
  view: RosterView;
  /** Koʻrinadigan belgilar: qarz ruxsati boʻlmasa «Qarzdor» yoʻq. */
  marks: readonly RosterMark[];
  /** Qarzlar hali kelmagan — «Qarzdor» sonsiz turadi. */
  debtsReady: boolean;
  onFilters: (f: RosterFilters) => void;
}

const TONE: Record<RosterMark, string> = {
  debt: 'bg-danger-bg text-danger',
  noParent: 'bg-warning-bg text-warning',
  noGroup: 'bg-bg text-text',
};

/** Hech kim boʻlmasa tugma ham yoʻq; tanlangani va hali sanalmagani turadi. */
export const visibleMarks = ({ marks, filters, view, debtsReady }: FilterProps): RosterMark[] =>
  marks.filter(
    (m) => view.marks[m] > 0 || filters.marks.includes(m) || (m === 'debt' && !debtsReady),
  );

/** «Qarzdor 8 · Ota-onasiz 11 · Guruhsiz 1»: bosilsa — faqat shular, yana bosilsa — hammasi. */
export function MarkPills(p: FilterProps) {
  const { filters: f, view } = p;
  const marks = visibleMarks(p);
  if (marks.length === 0) return null;
  const label = (m: RosterMark) =>
    m === 'debt' && !p.debtsReady ? c.marks[m] : `${c.marks[m]} ${view.marks[m]}`;
  return (
    <div
      role="group"
      aria-label={c.marksLabel}
      className="flex flex-wrap gap-1.5 min-[375px]:gap-2"
    >
      {marks.map((m) => {
        const on = f.marks.includes(m);
        return (
          <button
            key={m}
            type="button"
            aria-pressed={on}
            onClick={() => p.onFilters(toggleMark(f, m))}
            className={`min-h-10 rounded-full px-2.5 text-[13px] whitespace-nowrap active:opacity-80 min-[375px]:px-3.5 min-[375px]:text-[15px] ${TONE[m]} ${
              on ? 'font-semibold ring-2 ring-current ring-inset' : ''
            }`}
          >
            {label(m)}
          </button>
        );
      })}
    </div>
  );
}

/** «Hammasi 35 · 9-A 11 …»: bitta guruhda kerak emas. */
export function GroupPills({ filters: f, view, onFilters }: FilterProps) {
  // Qidirilganda faqat topilgan guruhlar qoladi.
  const groups = view.groups.filter((g) => g.count > 0 || g.id === f.groupId);
  if (groups.length < 2 && f.groupId === null) return null;
  return (
    <FilterBar label={c.groups}>
      <Pills
        label={c.groups}
        value={f.groupId ?? ALL}
        onChange={(v) => onFilters(pickGroup(f, v === ALL ? null : v))}
        options={[
          { value: ALL, label: fill(c.all, view.total) },
          ...groups.map((g) => ({
            value: g.id,
            label: fill(c.group, g.count).replace('{group}', g.short),
          })),
        ]}
      />
    </FilterBar>
  );
}

/** Kompyuterda guruhlar bitta roʻyxatdan tanlanadi. */
export function GroupSelect({ filters: f, view, onFilters }: FilterProps) {
  const groups = view.groups.filter((g) => g.count > 0 || g.id === f.groupId);
  if (groups.length < 2 && f.groupId === null) return null;
  return (
    <span className="self-start [&>label]:h-11 [&>label]:text-[15px]">
      <FilterSelect
        label={c.groups}
        icon={Users}
        value={f.groupId ?? ALL}
        defaultValue={ALL}
        options={[
          { value: ALL, label: t.deskTables.allGroups },
          ...groups.map((g) => ({
            value: g.id,
            label: fill(c.group, g.count).replace('{group}', g.short),
          })),
        ]}
        onChange={(v) => onFilters(pickGroup(f, v === ALL ? null : v))}
      />
    </span>
  );
}

/** Qidiruv ichidagi filtr belgisi; sahifada koʻrinmaydigan tanlov boʻlsa — soni bilan. */
export function FilterButton({ filters, onOpen }: { filters: RosterFilters; onOpen: () => void }) {
  const n = hiddenFilters(filters);
  return (
    <button
      type="button"
      aria-label={n > 0 ? fill(c.filtersOn, n) : c.filters}
      aria-haspopup="dialog"
      onClick={onOpen}
      className="relative grid size-11 place-items-center text-link active:opacity-60"
    >
      <SlidersHorizontal className="size-5" aria-hidden />
      {n > 0 && (
        <span
          aria-hidden
          className="absolute top-1 right-1 min-w-4 rounded-full bg-primary px-1 text-center text-[11px] leading-4 font-bold text-primary-text"
        >
          {n}
        </span>
      )}
    </button>
  );
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2">
    <SectionTitle>{title}</SectionTitle>
    {children}
  </section>
);

function FanPills(p: FilterProps & { fans: readonly FanOption[] }) {
  if (p.fans.length === 0 || p.filters.archived) return null;
  return (
    <Block title={c.course}>
      <Pills
        wrap
        label={c.course}
        value={p.filters.fan ?? ALL}
        onChange={(v) => p.onFilters(pickFan(p.filters, v === ALL ? null : v))}
        options={[
          { value: ALL, label: c.allCourses },
          ...p.fans.map((x) => ({ value: x.id, label: x.name })),
        ]}
      />
    </Block>
  );
}

export interface FilterSheetProps extends FilterProps {
  fans: readonly FanOption[];
  /** Oʻqiyotganlar va arxivdagilar soni; kelmagan boʻlsa — sonsiz. */
  counts: { active: number; archived: number } | undefined;
  onClose: () => void;
}

/** Filtr oynasi: arxiv, kimlar, fan va tartib; tanlov shu zahoti roʻyxatga tushadi. */
export function FilterSheet(p: FilterSheetProps) {
  const { filters: f, counts } = p;
  useBackButton(p.onClose);
  const status = (v: 'active' | 'archived') =>
    counts ? `${c.status[v]} ${counts[v]}` : c.status[v];
  const sorts = ROSTER_SORTS.filter((v) => v !== 'debt' || p.marks.includes('debt'));
  return (
    <BottomSheet cards label={c.filters} onClose={p.onClose}>
      <div className="flex min-h-11 items-center justify-between gap-3 px-1">
        <h2 className="text-lg font-bold text-text">{c.filters}</h2>
        <button
          type="button"
          onClick={() => p.onFilters({ ...ROSTER_START, q: f.q })}
          className="-mr-1 min-h-11 px-1 text-[15px] font-semibold text-link active:opacity-60"
        >
          {c.reset}
        </button>
      </div>
      <Segmented<'active' | 'archived'>
        label={c.status.label}
        value={f.archived ? 'archived' : 'active'}
        options={(['active', 'archived'] as const).map((v) => ({ value: v, label: status(v) }))}
        onChange={(v) => p.onFilters(pickArchive(f, v === 'archived'))}
      />
      {visibleMarks(p).length > 0 && (
        <Block title={c.marksLabel}>
          <MarkPills {...p} />
        </Block>
      )}
      <FanPills {...p} />
      <Block title={c.sort}>
        <Pills
          wrap
          label={c.sort}
          value={f.sort}
          onChange={(sort) => p.onFilters({ ...f, sort })}
          options={sorts.map((v) => ({ value: v, label: c.sorts[v] }))}
        />
      </Block>
      <div className="pt-1">
        <PrimaryButton onClick={p.onClose}>{fill(c.show, p.view.shown.length)}</PrimaryButton>
      </div>
    </BottomSheet>
  );
}
